// Commandes : écriture (checkout, webhook Stripe) et gestion (admin). ⚠️ Fichier réservé au serveur : utilise la service role.
import { adminClient } from "./supabase";

export const ORDER_STATUSES = ["pending", "paid", "preparing", "shipped", "delivered", "cancelled", "refunded"] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];
/** Statuts que l'admin peut choisir (pending = paiement non terminé, jamais affiché). */
/** « refunded » n'est pas choisissable à la main : on ne passe par là qu'en remboursant vraiment (voir lib/refund.ts). */
export const ADMIN_STATUSES: OrderStatus[] = ["paid", "preparing", "shipped", "delivered", "cancelled"];

export type AdminOrder = {
  id: string;
  number: string;
  status: OrderStatus;
  name: string;
  email: string;
  phone: string;
  relay: { name: string; address: string; zip: string; city: string } | null;
  carrier: string;
  tracking: string;
  trackingUrl: string;
  subtotal: number;
  shipping: number;
  total: number;
  internalNote: string;
  source: "stripe" | "simulation";
  /** Montant déjà remboursé (€) et historique des remboursements faits depuis le panneau. */
  refunded: number;
  refunds: { amount: number; reason: string; at: string }[];
  createdAt: string;
  paidAt: string | null;
  preparingAt: string | null;
  shippedAt: string | null;
  deliveredAt: string | null;
  items: { name: string; qty: number; unit: number; details: string[] }[];
};

type Row = {
  id: string; order_number: string; status: OrderStatus; customer_name: string | null; customer_email: string | null; customer_phone: string | null;
  shipping_address: { relay_name?: string; line1?: string; postal_code?: string; city?: string } | null;
  carrier: string | null; tracking_number: string | null; tracking_url: string | null;
  subtotal: number | string; shipping: number | string; total: number | string; internal_note: string | null; source: "stripe" | "simulation";
  created_at: string; paid_at: string | null; preparing_at: string | null; shipped_at: string | null; delivered_at: string | null;
  refunded_amount?: number | string | null;
  order_refunds?: { amount: number | string; reason: string | null; created_at: string }[];
  order_items?: { name: string; qty: number; unit_price: number | string; details: string[] | null }[];
};

const toOrder = (r: Row): AdminOrder => ({
  id: r.id, number: r.order_number, status: r.status,
  name: r.customer_name ?? "", email: r.customer_email ?? "", phone: r.customer_phone ?? "",
  relay: r.shipping_address ? { name: r.shipping_address.relay_name ?? "", address: r.shipping_address.line1 ?? "", zip: r.shipping_address.postal_code ?? "", city: r.shipping_address.city ?? "" } : null,
  carrier: r.carrier ?? "", tracking: r.tracking_number ?? "", trackingUrl: r.tracking_url ?? "",
  subtotal: Number(r.subtotal), shipping: Number(r.shipping), total: Number(r.total),
  internalNote: r.internal_note ?? "", source: r.source,
  refunded: Number(r.refunded_amount ?? 0),
  refunds: (r.order_refunds ?? []).map((f) => ({ amount: Number(f.amount), reason: f.reason ?? "", at: f.created_at })).sort((a, b) => a.at.localeCompare(b.at)),
  createdAt: r.created_at, paidAt: r.paid_at, preparingAt: r.preparing_at, shippedAt: r.shipped_at, deliveredAt: r.delivered_at,
  items: (r.order_items ?? []).map((i) => ({ name: i.name, qty: i.qty, unit: Number(i.unit_price), details: i.details ?? [] })),
});

// ---------- Création (côté client du site) ----------
export type NewOrder = {
  number: string;
  stripeSessionId?: string;
  stripePaymentIntent?: string | null;
  userId?: string; // client connecté (carnet d'adresses, historique)
  status: "pending" | "paid";
  source: "stripe" | "simulation";
  name: string; email: string; phone: string;
  relay: { id?: string; name: string; address: string; zip: string; city: string };
  carrier: string;
  subtotal: number; shipping: number; total: number;
  items: { name: string; qty: number; unit: number; details: string[]; weightG: number; slug?: string; personalized?: boolean }[];
};

/** Enregistre une commande et ses lignes. Si les lignes échouent, la commande est retirée (tout ou rien). */
export async function createOrder(o: NewOrder): Promise<void> {
  const sb = adminClient();
  const { data, error } = await sb
    .from("orders")
    .insert({
      order_number: o.number, stripe_session_id: o.stripeSessionId ?? null, stripe_payment_intent: o.stripePaymentIntent ?? null, user_id: o.userId ?? null, status: o.status, source: o.source,
      customer_name: o.name, customer_email: o.email, customer_phone: o.phone,
      shipping_address: { relay_id: o.relay.id ?? "", relay_name: o.relay.name, line1: o.relay.address, postal_code: o.relay.zip, city: o.relay.city, country: "FR" },
      carrier: o.carrier, subtotal: o.subtotal, shipping: o.shipping, total: o.total,
      paid_at: o.status === "paid" ? new Date().toISOString() : null,
    })
    .select("id")
    .single();
  if (error) throw new Error(`Enregistrement de la commande impossible : ${error.message}`);
  const { error: e2 } = await sb.from("order_items").insert(
    o.items.map((i) => ({ order_id: data.id, name: i.name, unit_price: i.unit, qty: i.qty, details: i.details, weight_g: i.weightG, product_slug: i.slug ?? null, personalized: i.personalized ?? false })),
  );
  if (e2) {
    await sb.from("orders").delete().eq("id", data.id);
    throw new Error(`Enregistrement des articles impossible : ${e2.message}`);
  }
}

/** Paiement confirmé : pending → paid (sans jamais rétrograder une commande déjà en préparation). Renvoie false si la commande est inconnue. */
export async function markPaid(sessionId: string, paymentIntent: string | null, totalEur: number): Promise<boolean> {
  const sb = adminClient();
  const { data, error } = await sb.from("orders").select("id,status").eq("stripe_session_id", sessionId).maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) return false;
  if (data.status === "pending") {
    const { error: e2 } = await sb
      .from("orders")
      .update({ status: "paid", paid_at: new Date().toISOString(), stripe_payment_intent: paymentIntent, total: totalEur })
      .eq("id", data.id)
      .eq("status", "pending");
    if (e2) throw new Error(e2.message);
  }
  return true;
}

/** Page de paiement abandonnée / expirée. */
export async function cancelPending(sessionId: string): Promise<void> {
  const { error } = await adminClient().from("orders").update({ status: "cancelled" }).eq("stripe_session_id", sessionId).eq("status", "pending");
  if (error) throw new Error(error.message);
}

// ---------- Admin ----------
const SELECT = "*, order_items(name, qty, unit_price, details), order_refunds(amount, reason, created_at)";

/** Commandes payées (les « pending » ne sont pas montrées), plus récentes d'abord. Lecture par pages de 1000 (limite de Supabase), jusqu'à 5000. */
export async function listOrders(): Promise<AdminOrder[]> {
  const sb = adminClient();
  const all: Row[] = [];
  for (let from = 0; from < 5000; from += 1000) {
    const { data, error } = await sb.from("orders").select(SELECT).neq("status", "pending").order("created_at", { ascending: false }).range(from, from + 999);
    if (error) throw new Error(`Lecture des commandes impossible : ${error.message}`);
    all.push(...(data as Row[]));
    if (data.length < 1000) break;
  }
  return all.map(toOrder);
}

export async function getOrder(id: string): Promise<AdminOrder | null> {
  const { data, error } = await adminClient().from("orders").select(SELECT).eq("id", id).maybeSingle();
  if (error) throw new Error(error.message);
  return data ? toOrder(data as Row) : null;
}

/** Stripe nous dit combien a été remboursé au total (ex. remboursement fait depuis le tableau de bord Stripe) : on aligne la commande. */
export async function syncRefund(paymentIntent: string, refundedEur: number): Promise<void> {
  const sb = adminClient();
  const { data } = await sb.from("orders").select("id,total,refunded_amount").eq("stripe_payment_intent", paymentIntent).maybeSingle();
  if (!data || Number(data.refunded_amount) === refundedEur) return;
  const up: Record<string, unknown> = { refunded_amount: refundedEur, refunded_at: new Date().toISOString() };
  if (refundedEur >= Number(data.total)) up.status = "refunded";
  const { error } = await sb.from("orders").update(up).eq("id", data.id);
  if (error) throw new Error(error.message);
}

export type OrderPatch = { status?: OrderStatus; carrier?: string; tracking?: string; trackingUrl?: string; internalNote?: string };

const clean = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : undefined);

export function sanitizePatch(v: unknown): OrderPatch | null {
  if (!v || typeof v !== "object") return null;
  const r = v as Record<string, unknown>;
  const p: OrderPatch = {};
  if (r.status !== undefined) {
    if (typeof r.status !== "string" || !ADMIN_STATUSES.includes(r.status as OrderStatus)) return null;
    p.status = r.status as OrderStatus;
  }
  const carrier = clean(r.carrier, 60), tracking = clean(r.tracking, 60), trackingUrl = clean(r.trackingUrl, 300), internalNote = clean(r.internalNote, 1000);
  if (carrier !== undefined) p.carrier = carrier;
  if (tracking !== undefined) p.tracking = tracking;
  if (trackingUrl !== undefined) {
    if (trackingUrl && !/^https?:\/\//i.test(trackingUrl)) return null;
    p.trackingUrl = trackingUrl;
  }
  if (internalNote !== undefined) p.internalNote = internalNote;
  return Object.keys(p).length ? p : null;
}

/** Modifie une commande : statut (avec les dates de chaque étape) et/ou suivi et note interne. Revenir en arrière efface les dates des étapes suivantes. */
export async function updateOrder(id: string, patch: OrderPatch): Promise<AdminOrder | null> {
  const sb = adminClient();
  const { data: cur, error } = await sb.from("orders").select("id,status,preparing_at,shipped_at,delivered_at").eq("id", id).maybeSingle();
  if (error) throw new Error(error.message);
  if (!cur || cur.status === "pending") return null;

  const up: Record<string, unknown> = {};
  if (patch.carrier !== undefined) up.carrier = patch.carrier;
  if (patch.tracking !== undefined) up.tracking_number = patch.tracking || null;
  if (patch.trackingUrl !== undefined) up.tracking_url = patch.trackingUrl || null;
  if (patch.internalNote !== undefined) up.internal_note = patch.internalNote || null;
  if (patch.status) {
    const now = new Date().toISOString();
    up.status = patch.status;
    if (patch.status === "paid") Object.assign(up, { preparing_at: null, shipped_at: null, delivered_at: null });
    if (patch.status === "preparing") Object.assign(up, { preparing_at: cur.preparing_at ?? now, shipped_at: null, delivered_at: null });
    if (patch.status === "shipped") Object.assign(up, { preparing_at: cur.preparing_at ?? now, shipped_at: now, delivered_at: null });
    if (patch.status === "delivered") Object.assign(up, { preparing_at: cur.preparing_at ?? now, shipped_at: cur.shipped_at ?? now, delivered_at: now });
  }
  const { data, error: e2 } = await sb.from("orders").update(up).eq("id", id).select(SELECT).single();
  if (e2) throw new Error(e2.message);
  return toOrder(data as Row);
}

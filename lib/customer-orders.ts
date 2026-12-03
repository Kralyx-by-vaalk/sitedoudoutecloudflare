// Commandes du client connecté (« Mon compte »). ⚠️ Serveur uniquement : on lit avec la service role mais TOUJOURS filtré sur le compte.
import type { CustomerSession } from "./customer-session";
import { mainImage } from "./catalog";
import { WARRANTY_YEARS, WITHDRAW_DAYS, type CustomerOrder } from "./customer-types";
import type { OrderStatus } from "./orders";
import { isPersonalizedLine } from "./personalized";
import { priceLine } from "./pricing";
import { refundOrder, RefundError } from "./refund";
import { getBooklet, getItems, getSettings } from "./store";
import { createRequest, SupportError } from "./support";
import { adminClient } from "./supabase";

type Row = {
  id: string; order_number: string; status: OrderStatus; source: string; user_id: string | null; customer_email: string | null; customer_name: string | null;
  shipping_address: { relay_name?: string; line1?: string; postal_code?: string; city?: string } | null;
  carrier: string | null; tracking_number: string | null; tracking_url: string | null;
  subtotal: number | string; shipping: number | string; total: number | string; refunded_amount: number | string | null;
  created_at: string; paid_at: string | null; preparing_at: string | null; shipped_at: string | null; delivered_at: string | null;
  order_items?: { name: string; qty: number; unit_price: number | string; details: string[] | null; product_slug: string | null; personalized: boolean | null }[];
  order_refunds?: { amount: number | string; created_at: string }[];
};
const SELECT = "*, order_items(name, qty, unit_price, details, product_slug, personalized), order_refunds(amount, created_at)";
const DAY = 86400000;
const escLike = (s: string) => s.replace(/[\\%_]/g, (c) => `\\${c}`);

/** Commandes du compte + celles passées sans compte avec la même adresse (seulement si l'e-mail du compte est confirmé). */
async function rowsFor(s: CustomerSession): Promise<Row[]> {
  const sb = adminClient();
  const mine = await sb.from("orders").select(SELECT).eq("user_id", s.userId).neq("status", "pending").order("created_at", { ascending: false }).limit(200);
  if (mine.error) throw new Error(mine.error.message);
  let rows = mine.data as Row[];
  if (s.verified) {
    const guest = await sb.from("orders").select(SELECT).is("user_id", null).ilike("customer_email", escLike(s.email)).neq("status", "pending").order("created_at", { ascending: false }).limit(200);
    if (guest.error) throw new Error(guest.error.message);
    const seen = new Set(rows.map((r) => r.id));
    rows = [...rows, ...(guest.data as Row[]).filter((r) => !seen.has(r.id))];
  }
  return rows.sort((a, b) => b.created_at.localeCompare(a.created_at));
}

async function ownedRow(s: CustomerSession, id: string): Promise<Row | null> {
  return (await rowsFor(s)).find((r) => r.id === id) ?? null;
}

export async function listCustomerOrders(s: CustomerSession): Promise<CustomerOrder[]> {
  const rows = await rowsFor(s);
  if (rows.length === 0) return [];
  const [items, settings, booklet] = await Promise.all([getItems(), getSettings(), getBooklet()]);
  const ids = rows.map((r) => r.id);
  const { data: reqs } = await adminClient().from("support_requests").select("id, number, kind, status, order_id").in("order_id", ids);
  const now = Date.now();

  return rows.map((r): CustomerOrder => {
    const total = Number(r.total), refunded = Number(r.refunded_amount ?? 0);
    const lines = (r.order_items ?? []).map((i) => {
      const details = i.details ?? [];
      const slug = i.product_slug ?? (i.name === "Livret personnalisé" ? "livret-sur-mesure" : items.find((x) => x.name === i.name)?.slug ?? null);
      const catalogItem = slug ? items.find((x) => x.slug === slug) : undefined;
      const priced = slug && catalogItem ? priceLine({ slug, qty: 1, details }, items, settings, booklet) : null; // null = n'existe plus / n'est plus proposé
      return {
        name: i.name, qty: i.qty, unit: Number(i.unit_price), details,
        personalized: Boolean(i.personalized) || isPersonalizedLine(slug, i.name, details),
        reorder: priced && slug && catalogItem ? { slug, name: priced.name, price: priced.unit, tint: catalogItem.tint, shape: catalogItem.shape, image: mainImage(catalogItem), details } : null,
      };
    });
    const allPerso = lines.length > 0 && lines.every((l) => l.personalized);
    const paid = ["paid", "preparing", "shipped", "delivered"].includes(r.status);
    const left = total - refunded > 0.004;
    const received = r.delivered_at ?? null;
    const withdrawUntil = received ? new Date(new Date(received).getTime() + WITHDRAW_DAYS * DAY).toISOString() : null;
    const warrantyFrom = r.delivered_at ?? r.shipped_at;
    const warrantyUntil = warrantyFrom ? new Date(new Date(warrantyFrom).setFullYear(new Date(warrantyFrom).getFullYear() + WARRANTY_YEARS)).toISOString() : null;
    const myReqs = (reqs ?? []).filter((q) => q.order_id === r.id);
    return {
      id: r.id, number: r.order_number, status: r.status, createdAt: r.created_at, paidAt: r.paid_at, preparingAt: r.preparing_at, shippedAt: r.shipped_at, deliveredAt: r.delivered_at,
      items: lines, subtotal: Number(r.subtotal), shipping: Number(r.shipping), total, refunded,
      refunds: (r.order_refunds ?? []).map((f) => ({ amount: Number(f.amount), at: f.created_at })).sort((a, b) => a.at.localeCompare(b.at)),
      carrier: r.carrier ?? "", tracking: r.tracking_number ?? "", trackingUrl: r.tracking_url ?? "",
      relay: r.shipping_address ? { name: r.shipping_address.relay_name ?? "", address: r.shipping_address.line1 ?? "", zip: r.shipping_address.postal_code ?? "", city: r.shipping_address.city ?? "" } : null,
      requests: myReqs.map((q) => ({ id: q.id, number: q.number, kind: q.kind, status: q.status })),
      can: {
        cancel: r.status === "paid" && refunded === 0,
        refund: paid && left,
        withdraw: paid && left && !allPerso && (!withdrawUntil || now <= new Date(withdrawUntil).getTime()),
        delivery: ["shipped", "delivered"].includes(r.status),
        warranty: ["shipped", "delivered"].includes(r.status) && (!warrantyUntil || now <= new Date(warrantyUntil).getTime()),
      },
      withdrawUntil, warrantyUntil,
    };
  });
}

/** Retrouve une commande du client par son numéro (reçu imprimable). */
export async function customerOrderByNumber(s: CustomerSession, number: string): Promise<CustomerOrder | null> {
  return (await listCustomerOrders(s)).find((o) => o.number === number) ?? null;
}

/** Vérifie qu'une commande est bien à ce client (demandes, annulation). */
export async function assertOwned(s: CustomerSession, orderId: string): Promise<{ id: string; number: string; items: string[] }> {
  const r = await ownedRow(s, orderId);
  if (!r) throw new SupportError("Commande introuvable.", 404);
  return { id: r.id, number: r.order_number, items: (r.order_items ?? []).map((i) => `${i.qty}× ${i.name}`) };
}

/**
 * Annulation par le client, seulement tant que la commande est « Nouvelle » (pas encore en préparation) : remboursement intégral automatique.
 * Le passage « Nouvelle → Annulée » est atomique : si tu mets la commande en préparation au même moment, l'annulation est refusée.
 */
export async function cancelOwnOrder(s: CustomerSession, orderId: string, origin: string): Promise<void> {
  const r = await ownedRow(s, orderId);
  if (!r) throw new SupportError("Commande introuvable.", 404);
  if (r.status !== "paid" || Number(r.refunded_amount ?? 0) > 0) throw new SupportError("Cette commande est déjà en préparation : elle ne peut plus être annulée en ligne. Faites une demande de rétractation ou écrivez-nous.");
  const sb = adminClient();
  const { data: locked, error } = await sb.from("orders").update({ status: "cancelled" }).eq("id", r.id).eq("status", "paid").select("id");
  if (error) throw new Error(error.message);
  if (!locked || locked.length === 0) throw new SupportError("Cette commande vient de passer en préparation : elle ne peut plus être annulée en ligne.");
  try {
    await refundOrder(r.id, Number(r.total), "Annulation par le client");
  } catch (e) {
    // Remboursement refusé : la commande reprend sa place. Sauf si Stripe a bien remboursé et que seul l'enregistrement a échoué (statut 500) : on ne la rouvre surtout pas.
    if (!(e instanceof RefundError && e.status === 500)) await sb.from("orders").update({ status: "paid" }).eq("id", r.id).eq("status", "cancelled");
    if (e instanceof RefundError) throw new SupportError(e.message, e.status);
    throw e;
  }
  await createRequest(
    { kind: "remboursement", userId: s.userId, orderId: r.id, orderNumber: r.order_number, name: s.name, email: s.email, reason: "Annulation avant préparation", message: `Annulation par le client depuis son compte. La commande ${r.order_number} a été remboursée automatiquement en totalité.`, status: "resolved" },
    origin, { ack: false },
  );
}

// Lecture du compte Stripe pour le panneau admin : solde, virements vers la banque, mouvements (paiements, remboursements, frais).
// ⚠️ Fichier réservé au serveur. Lecture seule : aucune écriture sur Stripe.
import Stripe from "stripe";
import { adminClient } from "./supabase";
import type { StripeData, StripePayout, StripeSummary, StripeTx } from "./stripe-types";

export class StripeAdminError extends Error {
  constructor(message: string, public status = 502) {
    super(message);
  }
}

const eur = (cents: number) => cents / 100;
const iso = (sec: number) => new Date(sec * 1000).toISOString();
const MAX_PAGES = 30; // 3 000 mouvements maximum par lecture
const LIST_MAX = 300; // mouvements renvoyés au panneau (les totaux, eux, portent sur tous)
const NOT_MONEY = new Set(["payout", "payout_reversal", "transfer", "transfer_reversal", "payout_failure", "payout_cancel"]);

type Src = Record<string, unknown> | string | null;
const asObj = (s: unknown): Record<string, unknown> | null => (s && typeof s === "object" ? (s as Record<string, unknown>) : null);
const idOf = (v: unknown): string | null => (typeof v === "string" ? v : (asObj(v)?.id as string | undefined) ?? null);

function kindOf(cat: string): StripeTx["kind"] {
  if (cat === "charge" || cat === "payment") return "payment";
  if (cat === "refund" || cat === "payment_refund") return "refund";
  if (cat === "dispute" || cat === "dispute_reversal") return "dispute";
  if (cat === "fee") return "fee";
  return "other";
}

function client(): Stripe {
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) throw new StripeAdminError("Stripe n'est pas configuré sur le site (STRIPE_SECRET_KEY).", 503);
  return new Stripe(key);
}

function describeSchedule(a: Stripe.Account): string | null {
  const s = a.settings?.payouts?.schedule;
  if (!s) return null;
  const delay = s.delay_days ? `, ${s.delay_days} jour${s.delay_days > 1 ? "s" : ""} après le paiement` : "";
  if (s.interval === "manual") return "Virements manuels : vous déclenchez vous-même le virement depuis Stripe.";
  if (s.interval === "daily") return `Virement automatique chaque jour${delay}.`;
  if (s.interval === "weekly") {
    const d: Record<string, string> = { monday: "lundi", tuesday: "mardi", wednesday: "mercredi", thursday: "jeudi", friday: "vendredi", saturday: "samedi", sunday: "dimanche" };
    return `Virement automatique chaque semaine (le ${d[s.weekly_anchor ?? ""] ?? "jour choisi"})${delay}.`;
  }
  if (s.interval === "monthly") return `Virement automatique une fois par mois (le ${s.monthly_anchor ?? "?"})${delay}.`;
  return null;
}

function toPayout(p: Stripe.Payout): StripePayout {
  const dest = asObj(p.destination);
  const bank = dest ? [dest.bank_name ?? dest.brand ?? "", dest.last4 ? `••${dest.last4}` : ""].filter(Boolean).join(" ") : "";
  return {
    id: p.id, amount: eur(p.amount), status: p.status as StripePayout["status"],
    created: iso(p.created), arrival: iso(p.arrival_date), method: p.method === "instant" ? "Instantané" : "Standard", bank, automatic: Boolean(p.automatic),
  };
}

/**
 * @param fromMs début de la période (null = depuis toujours)
 * @param light  true = uniquement solde + totaux (tableau de bord) ; false = tout (onglet Encaissements)
 */
export async function loadStripe(fromMs: number | null, light: boolean): Promise<StripeData> {
  const stripe = client();
  try {
    const bal = await stripe.balance.retrieve();
    const sum = (a: { amount: number; currency: string }[]) => a.filter((x) => x.currency === "eur").reduce((s, x) => s + x.amount, 0);
    const balance = { available: eur(sum(bal.available)), pending: eur(sum(bal.pending)) };

    // --- Mouvements de la période ---
    const raw: Stripe.BalanceTransaction[] = [];
    let after: string | undefined;
    let truncated = false;
    for (let page = 0; ; page++) {
      if (page >= MAX_PAGES) { truncated = true; break; }
      const r = await stripe.balanceTransactions.list({
        limit: 100, currency: "eur", ...(after ? { starting_after: after } : {}),
        ...(fromMs ? { created: { gte: Math.floor(fromMs / 1000) } } : {}),
        ...(light ? {} : { expand: ["data.source"] }),
      });
      raw.push(...r.data);
      if (!r.has_more || r.data.length === 0) break;
      after = r.data[r.data.length - 1].id;
    }
    const money = raw.filter((t) => !NOT_MONEY.has(t.reporting_category ?? "") && !t.type.startsWith("payout"));

    const summary: StripeSummary = { gross: 0, paymentCount: 0, refunds: 0, refundCount: 0, fees: 0, other: 0, net: 0 };
    for (const t of money) {
      const k = kindOf(t.reporting_category ?? t.type);
      summary.net += t.net;
      if (k === "payment") { summary.gross += t.amount; summary.fees += t.fee; summary.paymentCount++; }
      else if (k === "refund") { summary.refunds += -t.amount; summary.fees += t.fee; summary.refundCount++; }
      else if (k === "fee") summary.fees += -t.amount + t.fee;
      else { summary.other += -t.net; }
    }
    for (const key of Object.keys(summary) as (keyof StripeSummary)[]) if (key !== "paymentCount" && key !== "refundCount") summary[key] = eur(summary[key]);

    const out: StripeData = { livemode: bal.livemode, balance, schedule: null, summary, nextPayout: null, truncated };

    // --- Virements vers la banque ---
    const pr = await stripe.payouts.list({ limit: 40, expand: ["data.destination"] });
    const payouts = pr.data.filter((p) => p.currency === "eur").map(toPayout);
    out.nextPayout = payouts.filter((p) => p.status === "pending" || p.status === "in_transit").sort((a, b) => a.arrival.localeCompare(b.arrival))[0] ?? null;
    if (light) return out;

    try { out.schedule = describeSchedule(await stripe.accounts.retrieveCurrent()); } catch { /* clé restreinte : on n'affiche simplement pas le rythme */ }
    out.payouts = payouts;
    out.paidOut = payouts.filter((p) => p.status === "paid" && (!fromMs || new Date(p.arrival).getTime() >= fromMs)).reduce((s, p) => s + p.amount, 0);

    // --- Liste détaillée (avec le n° de commande quand on le retrouve) ---
    const charges = new Map<string, { gross: number; fee: number; refunded: number }>();
    const shown = money.slice(0, LIST_MAX);
    const piOf = new Map<string, string>();
    for (const t of money) {
      const src = asObj(t.source as Src);
      if (!src) continue;
      const k = kindOf(t.reporting_category ?? t.type);
      if (k === "payment") {
        const id = idOf(src);
        if (id) charges.set(id, { gross: t.amount, fee: t.fee, refunded: charges.get(id)?.refunded ?? 0 });
      }
    }
    for (const t of money) {
      const src = asObj(t.source as Src);
      if (!src) continue;
      const k = kindOf(t.reporting_category ?? t.type);
      if (k === "refund") {
        const cid = idOf(src.charge);
        const c = cid ? charges.get(cid) : undefined;
        if (cid && c) c.refunded += -t.amount;
        else if (cid) charges.set(cid, { gross: 0, fee: 0, refunded: -t.amount });
      }
      const pi = idOf(src.payment_intent);
      if (pi) piOf.set(t.id, pi);
    }
    out.feesLostOnRefunds = eur([...charges.values()].filter((c) => c.gross > 0 && c.refunded >= c.gross).reduce((s, c) => s + c.fee, 0));

    const orderByPi = new Map<string, { id: string; number: string; name: string }>();
    const pis = [...new Set(shown.map((t) => piOf.get(t.id)).filter((x): x is string => !!x))];
    try {
      const sb = adminClient();
      for (let i = 0; i < pis.length; i += 100) {
        const { data } = await sb.from("orders").select("id,order_number,customer_name,stripe_payment_intent").in("stripe_payment_intent", pis.slice(i, i + 100));
        for (const o of data ?? []) orderByPi.set(o.stripe_payment_intent as string, { id: o.id as string, number: o.order_number as string, name: (o.customer_name as string) ?? "" });
      }
    } catch { /* base indisponible : la liste reste lisible sans les n° de commande */ }

    out.transactions = shown.map((t): StripeTx => {
      const kind = kindOf(t.reporting_category ?? t.type);
      const pi = piOf.get(t.id);
      const order = pi ? (orderByPi.get(pi) ?? null) : null;
      const base = kind === "payment" ? "Paiement" : kind === "refund" ? "Remboursement" : kind === "dispute" ? "Litige" : kind === "fee" ? "Frais Stripe" : "Ajustement";
      return { id: t.id, at: iso(t.created), kind, label: order ? `${base} · ${order.number}` : t.description ? `${base} · ${t.description}` : base, gross: eur(t.amount), fee: eur(t.fee), net: eur(t.net), availableOn: iso(t.available_on), order };
    });
    return out;
  } catch (e) {
    if (e instanceof StripeAdminError) throw e;
    console.error("Stripe (lecture) :", e);
    const msg = (e as Error).message ?? "";
    throw new StripeAdminError(/permission|restricted|rak_/i.test(msg)
      ? "La clé Stripe du site n'a pas le droit de lire le solde. Utilisez la clé secrète (sk_…) ou donnez la lecture « Solde », « Virements » et « Transactions » à votre clé restreinte."
      : `Stripe ne répond pas : ${msg}`);
  }
}

// Cartes enregistrées des clients (Stripe). Le site ne voit ni ne garde jamais de numéro de carte : seulement l'identifiant client Stripe
// et, pour l'affichage, la marque / les 4 derniers chiffres / la date d'expiration que Stripe renvoie. ⚠️ Serveur uniquement.
import Stripe from "stripe";
import type { CustomerSession } from "./customer-session";
import { adminClient } from "./supabase";

export class CardError extends Error {
  constructor(message: string, public status = 400) {
    super(message);
  }
}

export function stripeClient(): Stripe {
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) throw new CardError("Paiement non configuré sur le site.", 503);
  return new Stripe(key);
}

/** Identifiant du client Stripe de ce compte (créé la première fois ; recréé si le mode test/réel a changé). */
export async function stripeCustomerFor(stripe: Stripe, s: CustomerSession): Promise<string> {
  const sb = adminClient();
  const { data } = await sb.from("customer_stripe").select("stripe_customer_id").eq("user_id", s.userId).maybeSingle();
  if (data?.stripe_customer_id) {
    try {
      const c = await stripe.customers.retrieve(data.stripe_customer_id);
      if (!("deleted" in c && c.deleted)) return data.stripe_customer_id;
    } catch {
      /* introuvable (autre mode Stripe, client supprimé) : on en recrée un */
    }
  }
  const created = await stripe.customers.create({ email: s.email, name: s.name, metadata: { user_id: s.userId } });
  const { error } = await sb.from("customer_stripe").upsert({ user_id: s.userId, stripe_customer_id: created.id });
  if (error) throw new Error(error.message);
  return created.id;
}

export type SavedCard = { id: string; brand: string; last4: string; expMonth: number; expYear: number; expired: boolean };

export async function listCards(stripe: Stripe, customerId: string): Promise<SavedCard[]> {
  const r = await stripe.paymentMethods.list({ customer: customerId, type: "card", limit: 20 });
  const now = new Date();
  return r.data.filter((p) => p.card).map((p) => ({
    id: p.id, brand: p.card!.brand, last4: p.card!.last4, expMonth: p.card!.exp_month, expYear: p.card!.exp_year,
    expired: p.card!.exp_year < now.getFullYear() || (p.card!.exp_year === now.getFullYear() && p.card!.exp_month < now.getMonth() + 1),
  }));
}

/** Retire une carte, seulement si elle appartient bien à ce client. */
export async function removeCard(stripe: Stripe, customerId: string, paymentMethodId: string): Promise<void> {
  const pm = await stripe.paymentMethods.retrieve(paymentMethodId).catch(() => null);
  const owner = pm && (typeof pm.customer === "string" ? pm.customer : pm.customer?.id);
  if (!pm || owner !== customerId) throw new CardError("Carte introuvable.", 404);
  await stripe.paymentMethods.detach(paymentMethodId);
}

/** Page Stripe pour ajouter une carte (sans paiement). */
export async function addCardSession(stripe: Stripe, customerId: string, origin: string): Promise<string> {
  const s = await stripe.checkout.sessions.create({
    mode: "setup", currency: "eur", customer: customerId, locale: "fr",
    success_url: `${origin}/compte?onglet=cartes&carte=ok`,
    cancel_url: `${origin}/compte?onglet=cartes`,
  });
  if (!s.url) throw new CardError("Stripe n'a pas renvoyé de page de saisie.", 502);
  return s.url;
}

import { NextResponse } from "next/server";
import Stripe from "stripe";
import { rememberCustomer } from "@/lib/addresses";
import { cancelPending, createOrder, markPaid, syncRefund } from "@/lib/orders";
import { sanitizeRelay } from "@/lib/relay";

export const runtime = "nodejs";

/**
 * Webhook Stripe : checkout.session.completed → commande « Nouvelle » ; checkout.session.expired → annulée ; charge.refunded → montant remboursé mis à jour.
 * Dashboard Stripe > Développeurs > Webhooks : adresse https://VOTRE-SITE/api/stripe/webhook, événements ci-dessus,
 * puis copier la « clé de signature » dans STRIPE_WEBHOOK_SECRET.
 */
export async function POST(req: Request) {
  const key = process.env.STRIPE_SECRET_KEY;
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  const sig = req.headers.get("stripe-signature");
  if (!key || !secret || !sig) return NextResponse.json({ error: "Webhook non configuré." }, { status: 400 });

  const stripe = new Stripe(key);
  let event: Stripe.Event;
  try {
    event = await stripe.webhooks.constructEventAsync(await req.text(), sig, secret, undefined, Stripe.createSubtleCryptoProvider()); // corps brut obligatoire pour vérifier la signature
  } catch {
    return NextResponse.json({ error: "Signature invalide." }, { status: 400 });
  }

  try {
    if (event.type === "checkout.session.completed" || event.type === "checkout.session.async_payment_succeeded") {
      const s = event.data.object as Stripe.Checkout.Session;
      if (s.payment_status === "paid") {
        const pi = typeof s.payment_intent === "string" ? s.payment_intent : (s.payment_intent?.id ?? null);
        const total = (s.amount_total ?? 0) / 100;
        const known = await markPaid(s.id, pi, total);
        if (!known) await createFromStripe(stripe, s, total); // filet de sécurité : la commande n'avait pas pu être enregistrée avant le paiement
        // Client connecté : on mémorise son point relais (et son profil s'il était vide) pour la prochaine fois.
        const m = s.metadata ?? {};
        if (m.user_id) await rememberCustomer(m.user_id, { prenom: m.prenom, nom: m.nom, tel: m.tel }, sanitizeRelay({ id: m.relay_id, name: m.relay_name, address: m.relay_address, zip: m.relay_zip, city: m.relay_city }));
      }
    } else if (event.type === "charge.refunded") {
      // Remboursement fait depuis le panneau (déjà enregistré) ou depuis Stripe : on aligne le montant remboursé.
      const c = event.data.object as Stripe.Charge;
      const pi = typeof c.payment_intent === "string" ? c.payment_intent : (c.payment_intent?.id ?? null);
      if (pi) await syncRefund(pi, c.amount_refunded / 100);
    } else if (event.type === "checkout.session.expired") {
      await cancelPending((event.data.object as Stripe.Checkout.Session).id);
    }
  } catch (e) {
    console.error("Webhook Stripe :", e);
    return NextResponse.json({ error: "Erreur de traitement." }, { status: 500 }); // Stripe réessaiera automatiquement
  }
  return NextResponse.json({ received: true });
}

async function createFromStripe(stripe: Stripe, s: Stripe.Checkout.Session, total: number) {
  const m = s.metadata ?? {};
  const lines = (await stripe.checkout.sessions.listLineItems(s.id, { limit: 100 })).data;
  const shipCents = Number(m.shipping_cents) || 0;
  const articles = shipCents > 0 ? lines.slice(0, -1) : lines;
  await createOrder({
    number: m.order_number || s.id,
    stripeSessionId: s.id,
    stripePaymentIntent: typeof s.payment_intent === "string" ? s.payment_intent : (s.payment_intent?.id ?? null),
    userId: m.user_id || undefined,
    status: "paid",
    source: "stripe",
    name: `${m.prenom ?? ""} ${m.nom ?? ""}`.trim() || s.customer_details?.name || "",
    email: s.customer_details?.email ?? "",
    phone: m.tel ?? "",
    relay: { id: m.relay_id, name: m.relay_name ?? "", address: m.relay_address ?? "", zip: m.relay_zip ?? "", city: m.relay_city ?? "" },
    carrier: m.carrier ?? "",
    subtotal: (total * 100 - shipCents) / 100,
    shipping: shipCents / 100,
    total,
    items: articles.map((l) => ({ name: l.description ?? "Article", qty: l.quantity ?? 1, unit: (l.amount_total ?? 0) / 100 / (l.quantity || 1), details: [], weightG: 0 })),
  });
}

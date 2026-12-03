import { NextResponse } from "next/server";
import Stripe from "stripe";
import { newOrderNumber } from "@/lib/order";
import { createOrder } from "@/lib/orders";
import type { ClientLine } from "@/lib/pricing";
import { quoteCart } from "@/lib/quote";
import { sanitizeRelay } from "@/lib/relay";
import { customerSession } from "@/lib/customer-session";
import { isPersonalizedLine } from "@/lib/personalized";
import { stripeCustomerFor } from "@/lib/stripe-customer";

export const runtime = "nodejs";

const txt = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");

/** Crée une session de paiement Stripe Checkout à partir du panier (prix recalculés ici, jamais repris du navigateur). */
export async function POST(req: Request) {
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) return NextResponse.json({ error: "Paiement non configuré (STRIPE_SECRET_KEY manquante)." }, { status: 500 });

  let body: { lines?: ClientLine[]; customer?: Record<string, unknown>; relay?: unknown; carrierId?: string; cgv?: boolean };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Requête invalide." }, { status: 400 });
  }

  // Coordonnées, point relais et acceptation des CGV (obligatoires, revérifiés ici).
  const c = body.customer ?? {};
  const prenom = txt(c.prenom, 60);
  const nom = txt(c.nom, 60);
  const tel = txt(c.tel, 20);
  const email = txt(c.email, 120);
  if (!prenom || !nom) return NextResponse.json({ error: "Prénom et nom obligatoires." }, { status: 400 });
  if (!/^\S+@\S+\.\S+$/.test(email)) return NextResponse.json({ error: "E-mail invalide." }, { status: 400 });
  if (!/^[+\d][\d\s.()-]{7,19}$/.test(tel) || tel.replace(/\D/g, "").length < 9) return NextResponse.json({ error: "Téléphone invalide." }, { status: 400 });
  const relay = sanitizeRelay(body.relay);
  if (!relay) return NextResponse.json({ error: "Point relais invalide." }, { status: 400 });
  if (body.cgv !== true) return NextResponse.json({ error: "Vous devez accepter les conditions générales de vente." }, { status: 400 });

  const raw = Array.isArray(body.lines) ? body.lines.slice(0, 30) : [];
  const quote = await quoteCart(raw);
  if (!quote) return NextResponse.json({ error: "Panier invalide." }, { status: 400 });
  if (quote.options.length === 0) return NextResponse.json({ error: "Aucun transporteur ne peut livrer ce colis. Contactez-nous." }, { status: 400 });
  const carrier = quote.options.find((o) => o.id === body.carrierId);
  if (!carrier) return NextResponse.json({ error: "Mode de livraison indisponible." }, { status: 400 });
  const { lines } = quote;
  const shipping = carrier.price;
  const number = newOrderNumber();
  const account = await customerSession(); // client connecté ? (son point relais sera mémorisé une fois la commande payée)
  const userId = account?.userId;
  const origin = req.headers.get("origin") ?? new URL(req.url).origin;

  const stripe = new Stripe(key);
  // Client connecté avec e-mail confirmé et même adresse qu'à l'étape « Identification » : paiement rattaché à son client Stripe,
  // ce qui lui permet de réutiliser (ou d'enregistrer, avec son accord sur la page Stripe) sa carte. Sinon : paiement invité classique.
  let customerId: string | undefined;
  if (account?.verified && account.email === email.toLowerCase()) {
    try {
      customerId = await stripeCustomerFor(stripe, account);
    } catch (e) {
      console.error("Client Stripe non créé (paiement invité à la place) :", e);
    }
  }
  try {
    const session = await stripe.checkout.sessions.create({
      mode: "payment",
      locale: "fr",
      currency: "eur",
      ...(customerId
        ? { customer: customerId, saved_payment_method_options: { payment_method_save: "enabled" as const, allow_redisplay_filters: ["always" as const, "limited" as const, "unspecified" as const] } }
        : { customer_email: email }),
      line_items: [
        ...lines.map((l) => ({
          quantity: l.qty,
          price_data: {
            currency: "eur",
            unit_amount: Math.round(l.unit * 100),
            product_data: { name: l.name, ...(l.details.length ? { description: l.details.join(" · ").slice(0, 900) } : {}) },
          },
        })),
        // Livraison = dernière ligne : le montant est verrouillé avec le reste. Absente si la livraison est offerte.
        ...(shipping > 0
          ? [{ quantity: 1, price_data: { currency: "eur", unit_amount: Math.round(shipping * 100), product_data: { name: `Livraison ${carrier.name} (point relais)` } } }]
          : []),
      ],
      // L'adresse est déjà choisie sur le site (point relais) : Stripe ne la redemande pas, il la garde sur le paiement.
      payment_intent_data: {
        description: `Commande ${number}`,
        metadata: { order_number: number },
        shipping: {
          name: `${prenom} ${nom}`,
          phone: tel,
          address: { line1: `Point Relais ${relay.name} - ${relay.address}`.slice(0, 200), postal_code: relay.zip, city: relay.city, country: "FR" },
        },
      },
      metadata: {
        order_number: number,
        carrier: carrier.name,
        shipping_cents: String(Math.round(shipping * 100)),
        prenom, nom, tel,
        relay_id: relay.id,
        relay_name: relay.name,
        relay_address: relay.address,
        relay_zip: relay.zip,
        relay_city: relay.city,
        cgv_accepted_at: new Date().toISOString(),
        ...(userId ? { user_id: userId } : {}),
      },
      success_url: `${origin}/commande/merci?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${origin}/commande`,
    });
    // La commande est enregistrée « en attente de paiement » (avec le détail exact des choix du client) ; le webhook Stripe la passe en « Nouvelle ».
    // Si l'enregistrement échoue, le paiement n'est pas bloqué : le webhook recréera la commande depuis Stripe.
    try {
      await createOrder({
        number, stripeSessionId: session.id, userId, status: "pending", source: "stripe",
        name: `${prenom} ${nom}`, email, phone: tel, relay, carrier: carrier.name,
        subtotal: quote.subtotal, shipping, total: quote.subtotal + shipping,
        items: lines.map((l, i) => ({ ...l, slug: raw[i]?.slug, personalized: isPersonalizedLine(raw[i]?.slug, l.name, l.details) })),
      });
    } catch (e) {
      console.error("Commande non enregistrée avant paiement (le webhook prendra le relais) :", e);
    }
    return NextResponse.json({ url: session.url });
  } catch (e) {
    console.error("Stripe checkout error", e);
    return NextResponse.json({ error: "Impossible de lancer le paiement. Réessayez dans un instant." }, { status: 502 });
  }
}

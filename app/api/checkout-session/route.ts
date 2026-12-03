import { NextResponse } from "next/server";
import Stripe from "stripe";

export const runtime = "nodejs";

/** Relit une session Stripe payée pour afficher la page de confirmation. */
export async function GET(req: Request) {
  const key = process.env.STRIPE_SECRET_KEY;
  const id = new URL(req.url).searchParams.get("id");
  if (!key || !id || !id.startsWith("cs_")) return NextResponse.json({ error: "Introuvable." }, { status: 404 });
  try {
    const s = await new Stripe(key).checkout.sessions.retrieve(id, { expand: ["line_items"] });
    if (s.payment_status !== "paid") return NextResponse.json({ error: "Paiement non finalisé." }, { status: 402 });
    const m = s.metadata ?? {};
    // Livraison : montant inscrit à la création (dernière ligne du paiement). Anciennes sessions : tarif Stripe.
    const shipCents = m.shipping_cents !== undefined ? Number(m.shipping_cents) || 0 : (s.total_details?.amount_shipping ?? 0);
    const items = s.line_items?.data ?? [];
    const articles = m.shipping_cents !== undefined && shipCents > 0 ? items.slice(0, -1) : items;
    const ship = s.collected_information?.shipping_details;
    const a = ship?.address;
    const relayLines = m.relay_name ? [m.relay_name, m.relay_address, `${m.relay_zip ?? ""} ${m.relay_city ?? ""}`.trim()] : null;
    return NextResponse.json({
      number: m.order_number ?? s.id,
      date: new Date(s.created * 1000).toISOString(),
      subtotal: ((s.amount_subtotal ?? 0) - (m.shipping_cents !== undefined ? shipCents : 0)) / 100,
      shipping: shipCents / 100,
      carrier: m.carrier || undefined,
      total: (s.amount_total ?? 0) / 100,
      customer: {
        nom: m.prenom ? `${m.prenom} ${m.nom ?? ""}`.trim() : (ship?.name ?? s.customer_details?.name ?? ""),
        email: s.customer_details?.email ?? "",
        adresse: (relayLines ?? (a ? [ship?.name, a.line1, a.line2, `${a.postal_code ?? ""} ${a.city ?? ""}`.trim()] : [])).filter(Boolean).join("\n"),
        note: m.note ?? "",
        tel: m.tel || undefined,
      },
      lines: articles.map((l, i) => ({
        id: `${i}`,
        name: l.description ?? "Article",
        qty: l.quantity ?? 1,
        price: (l.amount_total ?? 0) / 100 / (l.quantity || 1),
        details: [],
      })),
    });
  } catch {
    return NextResponse.json({ error: "Introuvable." }, { status: 404 });
  }
}

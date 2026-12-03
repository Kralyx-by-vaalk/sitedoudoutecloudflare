import { NextResponse } from "next/server";
import { newOrderNumber } from "@/lib/order";
import { rememberCustomer } from "@/lib/addresses";
import { createOrder } from "@/lib/orders";
import type { ClientLine } from "@/lib/pricing";
import { quoteCart } from "@/lib/quote";
import { sanitizeRelay } from "@/lib/relay";
import { supabaseConfigured } from "@/lib/supabase";
import { currentUserId } from "@/lib/supabase-auth";

export const runtime = "nodejs";

const txt = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");

/** Mode démonstration (NEXT_PUBLIC_ORDER_SIMULATION ≠ false) : enregistre une fausse commande « Nouvelle » pour tester le panneau admin. Aucun paiement. */
export async function POST(req: Request) {
  if (process.env.NEXT_PUBLIC_ORDER_SIMULATION === "false") return NextResponse.json({ error: "Indisponible." }, { status: 404 });
  if (!supabaseConfigured) return NextResponse.json({ error: "Supabase non configuré." }, { status: 503 });
  let body: { lines?: ClientLine[]; customer?: Record<string, unknown>; relay?: unknown; carrierId?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Requête invalide." }, { status: 400 });
  }
  const c = body.customer ?? {};
  const relay = sanitizeRelay(body.relay);
  const quote = await quoteCart(Array.isArray(body.lines) ? body.lines.slice(0, 30) : []);
  if (!relay || !quote) return NextResponse.json({ error: "Commande invalide." }, { status: 400 });
  const carrier = quote.options.find((o) => o.id === body.carrierId) ?? quote.options[0];
  if (!carrier) return NextResponse.json({ error: "Aucun transporteur." }, { status: 400 });
  const number = newOrderNumber();
  const userId = await currentUserId();
  try {
    await createOrder({
      number, userId, status: "paid", source: "simulation",
      name: `${txt(c.prenom, 60)} ${txt(c.nom, 60)}`.trim(), email: txt(c.email, 120), phone: txt(c.tel, 20),
      relay, carrier: carrier.name, subtotal: quote.subtotal, shipping: carrier.price, total: quote.subtotal + carrier.price,
      items: quote.lines,
    });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: "Enregistrement impossible." }, { status: 500 });
  }
  if (userId) await rememberCustomer(userId, { prenom: txt(c.prenom, 60), nom: txt(c.nom, 60), tel: txt(c.tel, 20) }, relay);
  return NextResponse.json({ number });
}

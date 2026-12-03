import { NextResponse } from "next/server";
import type { ClientLine } from "@/lib/pricing";
import { quoteCart } from "@/lib/quote";

export const runtime = "nodejs";

/** Tarifs de livraison possibles pour un panier (prix et poids recalculés ici, jamais repris du navigateur). */
export async function POST(req: Request) {
  let body: { lines?: ClientLine[] } = {};
  try {
    body = await req.json();
  } catch {}
  const q = await quoteCart(Array.isArray(body.lines) ? body.lines.slice(0, 30) : []);
  if (!q) return NextResponse.json({ error: "Panier invalide." }, { status: 400 });
  return NextResponse.json({ subtotal: q.subtotal, weightKg: q.weightKg, options: q.options, units: q.lines.map((l) => l.unit) });
}

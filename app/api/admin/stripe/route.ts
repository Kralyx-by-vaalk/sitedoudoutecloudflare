import { NextResponse } from "next/server";
import { isAdmin } from "@/lib/admin-auth";
import { loadStripe, StripeAdminError } from "@/lib/stripe-balance";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 30;

/** Solde, virements et mouvements Stripe. ?from=<ms> (début de période), ?light=1 (tableau de bord : totaux seulement). Lecture seule. */
export async function GET(req: Request) {
  if (!(await isAdmin())) return NextResponse.json({ error: "Non autorisé." }, { status: 401 });
  const u = new URL(req.url);
  const f = u.searchParams.get("from");
  const from = f && /^\d{1,14}$/.test(f) ? Number(f) : null;
  try {
    return NextResponse.json(await loadStripe(from, u.searchParams.get("light") === "1"));
  } catch (e) {
    if (e instanceof StripeAdminError) return NextResponse.json({ error: e.message }, { status: e.status });
    console.error(e);
    return NextResponse.json({ error: "Impossible de lire Stripe pour le moment." }, { status: 500 });
  }
}

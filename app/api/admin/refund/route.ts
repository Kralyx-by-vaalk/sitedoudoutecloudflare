import { NextResponse } from "next/server";
import { isAdmin } from "@/lib/admin-auth";
import { refundOrder, RefundError } from "@/lib/refund";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Rembourse une commande : { id, amount (€), reason, note? }. */
export async function POST(req: Request) {
  if (!(await isAdmin())) return NextResponse.json({ error: "Non autorisé." }, { status: 401 });
  const b = (await req.json().catch(() => ({}))) as { id?: unknown; amount?: unknown; reason?: unknown; note?: unknown };
  const amount = typeof b.amount === "number" ? b.amount : Number.NaN;
  if (typeof b.id !== "string" || b.id.length > 64 || !Number.isFinite(amount) || amount <= 0 || amount > 100000) return NextResponse.json({ error: "Remboursement invalide." }, { status: 400 });
  const reason = [typeof b.reason === "string" ? b.reason.trim().slice(0, 80) : "", typeof b.note === "string" ? b.note.trim().slice(0, 200) : ""].filter(Boolean).join(" — ");
  try {
    return NextResponse.json({ order: await refundOrder(b.id, amount, reason) });
  } catch (e) {
    if (e instanceof RefundError) return NextResponse.json({ error: e.message }, { status: e.status });
    console.error(e);
    return NextResponse.json({ error: "Remboursement impossible pour le moment. Réessayez dans un instant." }, { status: 500 });
  }
}

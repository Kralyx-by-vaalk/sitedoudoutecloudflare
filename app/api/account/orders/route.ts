// Commandes du client connecté : GET = liste ; POST { action: "cancel", id } = annulation (tant que la commande n'est pas en préparation).
import { NextResponse } from "next/server";
import { cancelOwnOrder, listCustomerOrders } from "@/lib/customer-orders";
import { customerSession } from "@/lib/customer-session";
import { SupportError } from "@/lib/support";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const fail = (error: string, status = 400) => NextResponse.json({ error }, { status });

export async function GET() {
  const s = await customerSession();
  if (!s) return fail("Connectez-vous pour voir vos commandes.", 401);
  try {
    return NextResponse.json({ orders: await listCustomerOrders(s) });
  } catch (e) {
    console.error(e);
    return fail("Impossible de charger vos commandes. Réessayez dans un instant.", 500);
  }
}

export async function POST(req: Request) {
  const s = await customerSession();
  if (!s) return fail("Connectez-vous pour continuer.", 401);
  const b = (await req.json().catch(() => ({}))) as { action?: unknown; id?: unknown };
  if (b.action !== "cancel" || typeof b.id !== "string" || b.id.length > 64) return fail("Demande invalide.");
  try {
    await cancelOwnOrder(s, b.id, req.headers.get("origin") ?? new URL(req.url).origin);
    return NextResponse.json({ orders: await listCustomerOrders(s) });
  } catch (e) {
    if (e instanceof SupportError) return fail(e.message, e.status);
    console.error(e);
    return fail("Annulation impossible pour le moment. Écrivez-nous et nous nous en occupons.", 500);
  }
}

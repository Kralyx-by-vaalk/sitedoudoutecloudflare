import { NextResponse } from "next/server";
import { isAdmin } from "@/lib/admin-auth";
import { listOrders, sanitizePatch, updateOrder } from "@/lib/orders";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Liste des commandes payées (le panneau la relit toutes les 30 s). */
export async function GET() {
  if (!(await isAdmin())) return NextResponse.json({ error: "Non autorisé." }, { status: 401 });
  try {
    return NextResponse.json({ orders: await listOrders() });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: "Impossible de lire les commandes." }, { status: 500 });
  }
}

/** Modifie une commande ({ id, ...changements }) ou plusieurs d'un coup ({ ids, status }). */
export async function PATCH(req: Request) {
  if (!(await isAdmin())) return NextResponse.json({ error: "Non autorisé." }, { status: 401 });
  let body: { id?: unknown; ids?: unknown } & Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Requête invalide." }, { status: 400 });
  }
  const patch = sanitizePatch(body);
  const ids = Array.isArray(body.ids) ? body.ids : [body.id];
  if (!patch || ids.length === 0 || ids.length > 100 || ids.some((i) => typeof i !== "string" || i.length > 64)) {
    return NextResponse.json({ error: "Modification invalide." }, { status: 400 });
  }
  try {
    const updated = [];
    for (const id of ids as string[]) {
      const o = await updateOrder(id, patch);
      if (o) updated.push(o);
    }
    return NextResponse.json({ orders: updated });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: "Impossible d'enregistrer. Réessayez dans un instant." }, { status: 500 });
  }
}

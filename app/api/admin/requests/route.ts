import { NextResponse } from "next/server";
import { isAdmin } from "@/lib/admin-auth";
import { adminReply, listAllRequests, SupportError, updateRequest } from "@/lib/support";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const fail = (error: string, status = 400) => NextResponse.json({ error }, { status });

/** Toutes les demandes des clients (le panneau les relit toutes les 30 s). */
export async function GET() {
  if (!(await isAdmin())) return fail("Non autorisé.", 401);
  try {
    return NextResponse.json({ requests: await listAllRequests() });
  } catch (e) {
    console.error(e);
    return fail("Impossible de lire les demandes.", 500);
  }
}

/** { id, status?, note? } : change le statut ou la note interne. */
export async function PATCH(req: Request) {
  if (!(await isAdmin())) return fail("Non autorisé.", 401);
  const b = (await req.json().catch(() => ({}))) as { id?: unknown; status?: unknown; note?: unknown };
  if (typeof b.id !== "string" || b.id.length > 64) return fail("Demande invalide.");
  try {
    return NextResponse.json({ request: await updateRequest(b.id, b) });
  } catch (e) {
    if (e instanceof SupportError) return fail(e.message, e.status);
    console.error(e);
    return fail("Impossible d'enregistrer.", 500);
  }
}

/** { id, body } : répond au client (fil de la demande + e-mail). */
export async function POST(req: Request) {
  if (!(await isAdmin())) return fail("Non autorisé.", 401);
  const b = (await req.json().catch(() => ({}))) as { id?: unknown; body?: unknown };
  const body = typeof b.body === "string" ? b.body.trim().slice(0, 5000) : "";
  if (typeof b.id !== "string" || b.id.length > 64 || !body) return fail("Écrivez votre réponse.");
  try {
    return NextResponse.json(await adminReply(b.id, body, req.headers.get("origin") ?? new URL(req.url).origin));
  } catch (e) {
    if (e instanceof SupportError) return fail(e.message, e.status);
    console.error(e);
    return fail("Envoi impossible.", 500);
  }
}

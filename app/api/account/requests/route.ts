// Demandes du client connecté : GET = ses demandes ; POST = nouvelle demande, ou { action: "message", id, body } pour écrire dans une demande existante.
import { NextResponse } from "next/server";
import { assertOwned } from "@/lib/customer-orders";
import { customerSession } from "@/lib/customer-session";
import { createRequest, customerMessage, listUserRequests, SupportError, toCustomerRequest } from "@/lib/support";
import { isKind, REASONS } from "@/lib/support-types";
import { adminClient } from "@/lib/supabase";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const fail = (error: string, status = 400) => NextResponse.json({ error }, { status });
const txt = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");

export async function GET() {
  const s = await customerSession();
  if (!s) return fail("Connectez-vous pour voir vos demandes.", 401);
  try {
    return NextResponse.json({ requests: (await listUserRequests(s.userId)).map(toCustomerRequest) });
  } catch (e) {
    console.error(e);
    return fail("Impossible de charger vos demandes.", 500);
  }
}

export async function POST(req: Request) {
  const s = await customerSession();
  if (!s) return fail("Connectez-vous pour envoyer une demande.", 401);
  const b = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const origin = req.headers.get("origin") ?? new URL(req.url).origin;

  // Anti-abus : 10 demandes / messages par heure et par compte.
  const since = new Date(Date.now() - 3600_000).toISOString();
  const sb = adminClient();
  const { count } = await sb.from("support_requests").select("id", { count: "exact", head: true }).eq("user_id", s.userId).gte("created_at", since);
  if ((count ?? 0) >= 10) return fail("Vous avez envoyé beaucoup de demandes à la suite. Réessayez dans un moment.", 429);

  try {
    if (b.action === "message") {
      const body = txt(b.body, 5000);
      if (!body || typeof b.id !== "string" || b.id.length > 64) return fail("Écrivez votre message.");
      const r = await customerMessage(s.userId, b.id, body, origin);
      return NextResponse.json({ request: toCustomerRequest(r) });
    }

    if (!isKind(b.kind)) return fail("Type de demande invalide.");
    const kind = b.kind;
    let orderId: string | undefined, orderNumber: string | undefined, orderItems: string[] = [];
    if (typeof b.orderId === "string" && b.orderId) {
      const o = await assertOwned(s, b.orderId);
      orderId = o.id; orderNumber = o.number; orderItems = o.items;
    } else if (kind !== "contact") {
      return fail("Choisissez la commande concernée.");
    }
    const picked = (Array.isArray(b.items) ? b.items : []).filter((i): i is string => typeof i === "string" && orderItems.includes(i));
    const reason = txt(b.reason, 120);
    if (reason && REASONS[kind].length && !REASONS[kind].includes(reason)) return fail("Motif invalide.");
    let message = txt(b.message, 5000);
    if (!message && kind === "retractation") message = "Je souhaite me rétracter de cette commande.";
    if (!message) return fail("Décrivez votre demande en quelques mots.");

    const { request, saved, mailed } = await createRequest({ kind, userId: s.userId, orderId, orderNumber, name: s.name, email: s.email, reason, items: picked, message }, origin);
    if (!saved && !mailed) return fail("Impossible d'envoyer votre demande pour le moment. Écrivez-nous directement par e-mail.", 502);
    return NextResponse.json({ number: request?.number ?? "", request: request ? toCustomerRequest(request) : null });
  } catch (e) {
    if (e instanceof SupportError) return fail(e.message, e.status);
    console.error(e);
    return fail("Envoi impossible. Réessayez dans un instant.", 500);
  }
}

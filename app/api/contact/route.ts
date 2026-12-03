import { NextResponse } from "next/server";
import { customerSession } from "@/lib/customer-session";
import { createRequest } from "@/lib/support";
import { TURNSTILE_ERROR, verifyTurnstile } from "@/lib/turnstile";

export const runtime = "nodejs";

const txt = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");

// Anti-spam léger : 5 messages par heure et par adresse IP. ⚠️ Sur Cloudflare, cette mémoire est propre à chaque instance du Worker :
// ce n'est qu'un garde-fou, la vraie protection est Turnstile (ci-dessous) + les règles de limitation du tableau de bord Cloudflare.
const hits = new Map<string, number[]>();
function limited(ip: string) {
  const now = Date.now();
  const recent = (hits.get(ip) ?? []).filter((t) => now - t < 3600_000);
  recent.push(now);
  hits.set(ip, recent);
  if (hits.size > 5000) hits.clear();
  return recent.length > 5;
}

/**
 * Formulaire de contact = demande « Service client » : gardée dans Supabase (visible dans /admin > Demandes),
 * envoyée à l'adresse choisie dans /admin > E-mails, avec confirmation au client si elle est activée.
 */
export async function POST(req: Request) {
  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Requête invalide." }, { status: 400 });
  }
  if (txt(body.website, 100)) return NextResponse.json({ ok: true }); // champ piège rempli par les robots : on fait semblant que c'est passé

  const name = txt(body.name, 120);
  const email = txt(body.email, 200);
  const message = txt(body.message, 5000);
  if (!name) return NextResponse.json({ error: "Indiquez votre prénom." }, { status: 400 });
  if (!/^\S+@\S+\.\S+$/.test(email)) return NextResponse.json({ error: "E-mail invalide." }, { status: 400 });
  if (!message) return NextResponse.json({ error: "Écrivez votre message." }, { status: 400 });
  if (limited(req.headers.get("cf-connecting-ip") || (req.headers.get("x-forwarded-for") ?? "").split(",")[0].trim() || "?")) {
    return NextResponse.json({ error: "Trop de messages envoyés. Réessayez un peu plus tard." }, { status: 429 });
  }

  if (!(await verifyTurnstile(body.turnstile, req))) return NextResponse.json({ error: TURNSTILE_ERROR }, { status: 403 });

  const account = await customerSession(); // connecté : le message apparaît aussi dans « Mes demandes » (seulement si l'adresse est celle du compte)
  const own = account && account.email === email.toLowerCase() ? account.userId : undefined;
  const { saved, mailed } = await createRequest({ kind: "contact", userId: own, name, email, message }, req.headers.get("origin") ?? new URL(req.url).origin);

  // Succès dès que le message est quelque part (base ou boîte mail). Échec seulement s'il est perdu.
  if (!saved && !mailed) return NextResponse.json({ error: "Impossible d'envoyer le message pour le moment. Écrivez-nous directement par e-mail." }, { status: 502 });
  return NextResponse.json({ ok: true });
}

import { NextResponse } from "next/server";
import { isAdmin } from "@/lib/admin-auth";
import { mailConfigured } from "@/lib/mail";
import { getTemplates, saveTemplate, sendTestEmail, setAllAdminTo, SupportError } from "@/lib/support";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const fail = (error: string, status = 400) => NextResponse.json({ error }, { status });
const fallback = () => process.env.SMTP_TO || process.env.SMTP_USER || "";

/** Réglages des e-mails : un modèle par type de demande, adresse de réception par défaut, état du SMTP. */
export async function GET() {
  if (!(await isAdmin())) return fail("Non autorisé.", 401);
  try {
    return NextResponse.json({ templates: await getTemplates(), mailConfigured, fallbackTo: fallback() });
  } catch (e) {
    console.error(e);
    return fail("Impossible de lire les réglages e-mail.", 500);
  }
}

/** { key, adminTo, notifyAdmin, sendCustomer, subject, body } : enregistre le modèle d'un type de demande. */
export async function PUT(req: Request) {
  if (!(await isAdmin())) return fail("Non autorisé.", 401);
  const b = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  try {
    return NextResponse.json({ template: await saveTemplate(b.key, b) });
  } catch (e) {
    if (e instanceof SupportError) return fail(e.message, e.status);
    console.error(e);
    return fail("Impossible d'enregistrer. Réessayez dans un instant.", 500);
  }
}

/** { adminTo } : même adresse de réception pour tous les types de demande. */
export async function PATCH(req: Request) {
  if (!(await isAdmin())) return fail("Non autorisé.", 401);
  const b = (await req.json().catch(() => ({}))) as { adminTo?: unknown };
  try {
    return NextResponse.json({ templates: await setAllAdminTo(b.adminTo) });
  } catch (e) {
    if (e instanceof SupportError) return fail(e.message, e.status);
    console.error(e);
    return fail("Impossible d'enregistrer. Réessayez dans un instant.", 500);
  }
}

/** { key, to } : envoie un e-mail d'exemple. */
export async function POST(req: Request) {
  if (!(await isAdmin())) return fail("Non autorisé.", 401);
  const b = (await req.json().catch(() => ({}))) as { key?: unknown; to?: unknown };
  try {
    await sendTestEmail(b.key, typeof b.to === "string" ? b.to.trim() : "");
    return NextResponse.json({ ok: true });
  } catch (e) {
    if (e instanceof SupportError) return fail(e.message, e.status);
    return fail("Envoi impossible.", 500);
  }
}

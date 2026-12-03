// Demandes des clients : enregistrement, fil de messages, e-mails (vers toi et vers le client). ⚠️ Serveur uniquement.
import { escapeHtml, mailConfigured, sendMail } from "./mail";
import { SITE } from "./site";
import { adminClient } from "./supabase";
import {
  DEFAULT_TEMPLATES, fillTemplate, isKind, KIND_LABEL, STATUSES,
  type CustomerRequest, type EmailTemplate, type Kind, type ReqStatus, type SupportMessage, type SupportRequest,
} from "./support-types";

export class SupportError extends Error {
  constructor(message: string, public status = 400) {
    super(message);
  }
}

type Row = {
  id: string; number: string; kind: string; status: string; user_id: string | null; order_id: string | null; order_number: string | null;
  name: string; email: string; reason: string; items: string[] | null; message: string; internal_note: string | null; created_at: string; updated_at: string;
  support_messages?: { id: string; author: "customer" | "admin"; body: string; created_at: string }[];
};
const SELECT = "*, support_messages(id, author, body, created_at)";

const toRequest = (r: Row): SupportRequest => ({
  id: r.id, number: r.number, kind: isKind(r.kind) ? r.kind : "contact", status: (STATUSES as readonly string[]).includes(r.status) ? (r.status as ReqStatus) : "new",
  userId: r.user_id, orderId: r.order_id, orderNumber: r.order_number ?? "", name: r.name, email: r.email, reason: r.reason, items: r.items ?? [],
  message: r.message, internalNote: r.internal_note ?? "", createdAt: r.created_at, updatedAt: r.updated_at,
  messages: (r.support_messages ?? []).map((m): SupportMessage => ({ id: m.id, author: m.author, body: m.body, at: m.created_at })).sort((a, b) => a.at.localeCompare(b.at)),
});
export const toCustomerRequest = ({ internalNote: _n, userId: _u, email: _e, name: _a, ...rest }: SupportRequest): CustomerRequest => rest;

const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const newNumber = () => "DEM-" + Array.from({ length: 6 }, () => ALPHABET[Math.floor(Math.random() * ALPHABET.length)]).join("");

// ---------- Modèles d'e-mails ----------
/** Modèles de chaque type de demande : ceux enregistrés dans l'admin, sinon les textes par défaut. */
export async function getTemplates(): Promise<Record<Kind, EmailTemplate>> {
  const { data } = await adminClient().from("email_templates").select("*");
  const rows = new Map((data ?? []).map((r) => [r.key as string, r]));
  const out = {} as Record<Kind, EmailTemplate>;
  for (const k of Object.keys(DEFAULT_TEMPLATES) as Kind[]) {
    const r = rows.get(k);
    out[k] = {
      key: k, adminTo: r?.admin_to ?? "", notifyAdmin: r?.notify_admin ?? true, sendCustomer: r?.send_customer ?? true,
      subject: r?.subject?.trim() ? r.subject : DEFAULT_TEMPLATES[k].subject, body: r?.body?.trim() ? r.body : DEFAULT_TEMPLATES[k].body,
    };
  }
  return out;
}

const validEmails = (s: string) => s.split(/[,;\s]+/).map((x) => x.trim()).filter((x) => /^\S+@\S+\.\S+$/.test(x));
export const cleanEmails = (s: string) => validEmails(s).join(", ");
/** Adresse qui reçoit les demandes de ce type : celle choisie dans l'admin, sinon SMTP_TO, sinon SMTP_USER. */
const adminAddress = (t: EmailTemplate) => cleanEmails(t.adminTo) || process.env.SMTP_TO || process.env.SMTP_USER || "";

const wrap = (text: string) => `<div style="font:15px/1.6 system-ui,sans-serif;color:#2b2350;white-space:pre-wrap">${escapeHtml(text)}</div>`;
export const firstName = (n: string) => n.trim().split(/\s+/)[0] || "";

export function templateVars(r: Pick<SupportRequest, "name" | "number" | "orderNumber" | "kind">): Record<string, string> {
  return { prenom: firstName(r.name), numero: r.number, commande: r.orderNumber || "—", type: KIND_LABEL[r.kind].toLowerCase(), site: SITE.name };
}

async function mailSafe(label: string, m: Parameters<typeof sendMail>[0]): Promise<boolean> {
  if (!mailConfigured || !m.to) return false;
  try {
    await sendMail(m);
    return true;
  } catch (e) {
    console.error(`E-mail « ${label} » non envoyé :`, e);
    return false;
  }
}

/** Prévient l'admin (adresse choisie pour ce type) et, si activé, envoie la confirmation au client. */
async function notifyNew(r: SupportRequest, origin: string, opts: { ack: boolean }): Promise<{ adminMailed: boolean }> {
  const t = (await getTemplates())[r.kind];
  let adminMailed = false;
  if (t.notifyAdmin) {
    const lines = [
      `Type : ${KIND_LABEL[r.kind]}`, `Demande : ${r.number}`, `Client : ${r.name} <${r.email}>`,
      r.orderNumber ? `Commande : ${r.orderNumber}` : "", r.items.length ? `Articles concernés : ${r.items.join(" | ")}` : "", r.reason ? `Motif : ${r.reason}` : "",
      "", r.message, "", `Répondre : directement à cet e-mail, ou depuis ${origin}/admin → Demandes.`,
    ].filter((l, i, a) => l !== "" || (i > 0 && a[i - 1] !== ""));
    adminMailed = await mailSafe("demande → admin", {
      to: adminAddress(t), replyTo: `${r.name.replace(/[<>",]/g, "")} <${r.email}>`,
      subject: `[${KIND_LABEL[r.kind]}] ${r.number} – ${r.name}${r.orderNumber ? ` (${r.orderNumber})` : ""}`,
      text: lines.join("\n"), html: wrap(lines.join("\n")),
    });
  }
  if (opts.ack && t.sendCustomer) {
    const v = templateVars(r);
    const body = fillTemplate(t.body, v);
    await mailSafe("confirmation → client", { to: r.email, subject: fillTemplate(t.subject, v), text: body, html: wrap(body) });
  }
  return { adminMailed };
}

export type NewRequest = {
  kind: Kind; userId?: string; orderId?: string; orderNumber?: string; name: string; email: string; reason?: string; items?: string[]; message: string;
  status?: ReqStatus;
};

/** Enregistre la demande puis envoie les e-mails. Renvoie la demande ; `saved`/`mailed` disent ce qui a marché (échec seulement si les deux ratent). */
export async function createRequest(input: NewRequest, origin: string, opts: { ack?: boolean } = {}): Promise<{ request: SupportRequest | null; saved: boolean; mailed: boolean }> {
  const number = newNumber();
  let request: SupportRequest | null = null;
  try {
    const { data, error } = await adminClient()
      .from("support_requests")
      .insert({
        number, kind: input.kind, status: input.status ?? "new", user_id: input.userId ?? null, order_id: input.orderId ?? null, order_number: input.orderNumber ?? null,
        name: input.name, email: input.email, reason: (input.reason ?? "").slice(0, 120), items: (input.items ?? []).slice(0, 30).map((i) => i.slice(0, 200)), message: input.message,
      })
      .select(SELECT)
      .single();
    if (error) throw new Error(error.message);
    request = toRequest(data as Row);
  } catch (e) {
    console.error("Demande non enregistrée :", e);
  }
  const draft: SupportRequest = request ?? {
    id: "", number, kind: input.kind, status: "new", userId: input.userId ?? null, orderId: input.orderId ?? null, orderNumber: input.orderNumber ?? "", name: input.name,
    email: input.email, reason: input.reason ?? "", items: input.items ?? [], message: input.message, internalNote: "", createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(), messages: [],
  };
  const { adminMailed } = await notifyNew(draft, origin, { ack: opts.ack !== false });
  return { request, saved: Boolean(request), mailed: adminMailed };
}

// ---------- Lecture ----------
export async function listAllRequests(): Promise<SupportRequest[]> {
  const { data, error } = await adminClient().from("support_requests").select(SELECT).order("created_at", { ascending: false }).limit(500);
  if (error) throw new Error(`Lecture des demandes impossible : ${error.message}`);
  return (data as Row[]).map(toRequest);
}
export async function listUserRequests(userId: string): Promise<SupportRequest[]> {
  const { data, error } = await adminClient().from("support_requests").select(SELECT).eq("user_id", userId).order("created_at", { ascending: false }).limit(200);
  if (error) throw new Error(error.message);
  return (data as Row[]).map(toRequest);
}
async function getRequest(id: string): Promise<SupportRequest | null> {
  const { data, error } = await adminClient().from("support_requests").select(SELECT).eq("id", id).maybeSingle();
  if (error) throw new Error(error.message);
  return data ? toRequest(data as Row) : null;
}

// ---------- Fil de discussion ----------
/** Message du client sur sa propre demande : la demande repasse en « Nouvelle » et l'admin est prévenu. */
export async function customerMessage(userId: string, id: string, body: string, origin: string): Promise<SupportRequest> {
  const r = await getRequest(id);
  if (!r || r.userId !== userId) throw new SupportError("Demande introuvable.", 404);
  const sb = adminClient();
  const { error } = await sb.from("support_messages").insert({ request_id: id, author: "customer", body });
  if (error) throw new Error(error.message);
  await sb.from("support_requests").update({ status: "new" }).eq("id", id);
  const t = (await getTemplates())[r.kind];
  if (t.notifyAdmin) {
    const text = `Nouveau message du client sur ${r.number} (${KIND_LABEL[r.kind]}${r.orderNumber ? `, commande ${r.orderNumber}` : ""}) :\n\n${body}\n\n${origin}/admin → Demandes`;
    await mailSafe("message client → admin", { to: adminAddress(t), replyTo: `${r.name.replace(/[<>",]/g, "")} <${r.email}>`, subject: `Re: [${KIND_LABEL[r.kind]}] ${r.number} – ${r.name}`, text, html: wrap(text) });
  }
  return (await getRequest(id))!;
}

/** Réponse de l'admin : enregistrée dans le fil ET envoyée par e-mail au client. */
export async function adminReply(id: string, body: string, origin: string): Promise<{ request: SupportRequest; mailed: boolean }> {
  const r = await getRequest(id);
  if (!r) throw new SupportError("Demande introuvable.", 404);
  const sb = adminClient();
  const { error } = await sb.from("support_messages").insert({ request_id: id, author: "admin", body });
  if (error) throw new Error(error.message);
  if (r.status === "new") await sb.from("support_requests").update({ status: "in_progress" }).eq("id", id);
  const link = `${origin}/compte?onglet=demandes&demande=${encodeURIComponent(r.number)}`;
  const ref = `Demande ${r.number} · ${KIND_LABEL[r.kind]}${r.orderNumber ? ` · commande ${r.orderNumber}` : ""}`;
  const text = [
    body, "", "—", ref, "",
    "IMPORTANT : pour nous répondre, merci de ne pas répondre à cet e-mail.",
    "Connectez-vous à votre compte client et répondez directement depuis votre demande :",
    link,
  ].join("\n");
  const html = `<div style="font:15px/1.6 system-ui,sans-serif;color:#2b2350">
<div style="white-space:pre-wrap">${escapeHtml(body)}</div>
<div style="margin:24px 0 8px;padding:16px 18px;background:#FFF4C2;border:2px solid #3E3560;border-radius:14px">
<p style="margin:0 0 6px;font-weight:700;font-size:16px">&#9888;&#65039; Pour nous répondre</p>
<p style="margin:0 0 12px">Merci de <strong>ne pas répondre à cet e-mail</strong> : votre réponse ne nous parviendrait pas. Répondez directement depuis votre <strong>compte client</strong> sur le site, dans « Mes demandes ».</p>
<a href="${escapeHtml(link)}" style="display:inline-block;padding:10px 20px;background:#3E3560;color:#fff;text-decoration:none;font-weight:700;border-radius:999px">Répondre depuis mon compte</a>
<p style="margin:12px 0 0;font-size:13px;word-break:break-all">Lien : <a href="${escapeHtml(link)}" style="color:#3E3560">${escapeHtml(link)}</a></p>
</div>
<p style="margin:12px 0 0;font-size:13px;color:#6b6585">${escapeHtml(ref)}</p>
</div>`;
  const mailed = await mailSafe("réponse → client", { to: r.email, subject: `Re: ${KIND_LABEL[r.kind]} ${r.number}`, text, html });
  return { request: (await getRequest(id))!, mailed };
}

export async function updateRequest(id: string, patch: { status?: unknown; note?: unknown }): Promise<SupportRequest> {
  const up: Record<string, unknown> = {};
  if (patch.status !== undefined) {
    if (typeof patch.status !== "string" || !(STATUSES as readonly string[]).includes(patch.status)) throw new SupportError("Statut invalide.");
    up.status = patch.status;
  }
  if (patch.note !== undefined) up.internal_note = typeof patch.note === "string" ? patch.note.trim().slice(0, 2000) || null : null;
  if (Object.keys(up).length === 0) throw new SupportError("Rien à modifier.");
  const { error } = await adminClient().from("support_requests").update(up).eq("id", id);
  if (error) throw new Error(error.message);
  const r = await getRequest(id);
  if (!r) throw new SupportError("Demande introuvable.", 404);
  return r;
}

// ---------- Réglages des e-mails (admin) ----------
export async function saveTemplate(key: unknown, v: unknown): Promise<EmailTemplate> {
  if (!isKind(key)) throw new SupportError("Type de demande inconnu.");
  const i = (v ?? {}) as Record<string, unknown>;
  const adminTo = typeof i.adminTo === "string" ? i.adminTo.trim() : "";
  if (adminTo && validEmails(adminTo).length === 0) throw new SupportError("Adresse e-mail invalide.");
  const subject = typeof i.subject === "string" ? i.subject.trim().slice(0, 200) : "";
  const body = typeof i.body === "string" ? i.body.trim().slice(0, 4000) : "";
  const { error } = await adminClient().from("email_templates").upsert({
    key, admin_to: cleanEmails(adminTo), notify_admin: i.notifyAdmin !== false, send_customer: i.sendCustomer !== false, subject, body, updated_at: new Date().toISOString(),
  });
  if (error) throw new Error(error.message);
  return (await getTemplates())[key];
}

/** Applique la même adresse de réception à tous les types de demande d'un coup (vide = revenir à l'adresse par défaut du serveur). Les textes restent intacts. */
export async function setAllAdminTo(to: unknown): Promise<Record<Kind, EmailTemplate>> {
  const raw = typeof to === "string" ? to.trim() : "";
  if (raw && validEmails(raw).length === 0) throw new SupportError("Adresse e-mail invalide.");
  const adminTo = cleanEmails(raw);
  const current = await getTemplates();
  const now = new Date().toISOString();
  const rows = (Object.keys(current) as Kind[]).map((k) => ({
    key: k, admin_to: adminTo, notify_admin: current[k].notifyAdmin, send_customer: current[k].sendCustomer, subject: current[k].subject, body: current[k].body, updated_at: now,
  }));
  const { error } = await adminClient().from("email_templates").upsert(rows);
  if (error) throw new Error(error.message);
  return getTemplates();
}

/** Envoie à `to` un exemple de la confirmation client de ce type (pour vérifier le SMTP et le rendu). */
export async function sendTestEmail(key: unknown, to: string): Promise<void> {
  if (!isKind(key)) throw new SupportError("Type de demande inconnu.");
  if (!/^\S+@\S+\.\S+$/.test(to)) throw new SupportError("Adresse e-mail invalide.");
  if (!mailConfigured) throw new SupportError("L'envoi d'e-mails n'est pas configuré (SMTP_HOST, SMTP_USER, SMTP_PASS dans Vercel).", 503);
  const t = (await getTemplates())[key];
  const v = templateVars({ name: "Camille Exemple", number: "DEM-TEST42", orderNumber: "EDEN-ABC234", kind: key });
  const body = `[Ceci est un e-mail de test]\n\n${fillTemplate(t.body, v)}`;
  try {
    await sendMail({ to, subject: fillTemplate(t.subject, v), text: body, html: wrap(body) });
  } catch (e) {
    console.error("E-mail de test :", e);
    throw new SupportError(`Le serveur d'e-mails a refusé l'envoi : ${(e as Error).message}`, 502);
  }
}

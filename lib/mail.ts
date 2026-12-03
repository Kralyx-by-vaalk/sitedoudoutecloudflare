// Envoi d'e-mails (SMTP, ex. Gmail). ⚠️ Fichier réservé au serveur.
// Variables (Vercel > Settings > Environment Variables) :
//   SMTP_HOST, SMTP_PORT (465 = SSL), SMTP_USER, SMTP_PASS (mot de passe d'application Gmail),
//   SMTP_FROM  (« Nom <adresse> » affiché comme expéditeur), SMTP_REPLY_TO (adresse où arrivent les réponses des clients),
//   SMTP_TO    (facultatif : où recevoir les messages du formulaire de contact ; par défaut SMTP_USER).
import nodemailer, { type Transporter } from "nodemailer";

export const mailConfigured = Boolean(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS);

let tx: Transporter | undefined;
function transport(): Transporter {
  const port = Number(process.env.SMTP_PORT) || 465;
  return (tx ??= nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port,
    secure: port === 465, // 465 = SSL direct ; 587 = STARTTLS
    auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
  }));
}

export type Mail = { to: string; subject: string; text: string; html?: string; replyTo?: string };

/** Envoie un e-mail. Lève une erreur si le SMTP n'est pas configuré ou refuse l'envoi. */
export async function sendMail(m: Mail): Promise<void> {
  if (!mailConfigured) throw new Error("SMTP non configuré (SMTP_HOST, SMTP_USER, SMTP_PASS).");
  await transport().sendMail({
    from: process.env.SMTP_FROM || process.env.SMTP_USER,
    to: m.to,
    replyTo: m.replyTo || process.env.SMTP_REPLY_TO || undefined,
    subject: m.subject,
    text: m.text,
    html: m.html,
  });
}

export const escapeHtml = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

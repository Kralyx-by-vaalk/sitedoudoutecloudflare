// Remboursement d'une commande depuis le panneau admin. ⚠️ Fichier réservé au serveur.
// Le serveur appelle Stripe (le client du site n'a jamais besoin d'ouvrir Stripe), puis garde la trace dans la base.
import Stripe from "stripe";
import { mailConfigured, sendMail } from "./mail";
import { getOrder, type AdminOrder } from "./orders";
import { adminClient } from "./supabase";

export const REFUND_REASONS = ["Demande du client", "Article abîmé ou défectueux", "Erreur de commande", "Colis perdu", "Geste commercial", "Autre"] as const;

export class RefundError extends Error {
  constructor(message: string, public status = 400) {
    super(message);
  }
}

const cents = (eur: number) => Math.round(eur * 100);

/** Rembourse `amountEur` (≤ reste remboursable). Passe la commande en « Remboursée » si tout est rendu. */
export async function refundOrder(orderId: string, amountEur: number, reason: string): Promise<AdminOrder> {
  const sb = adminClient();
  const { data: o, error } = await sb.from("orders").select("id,order_number,status,source,total,refunded_amount,paid_at,stripe_payment_intent,stripe_session_id,customer_email,customer_name").eq("id", orderId).maybeSingle();
  if (error) throw new Error(error.message);
  if (!o) throw new RefundError("Commande introuvable.", 404);
  if (!o.paid_at || o.status === "pending") throw new RefundError("Cette commande n'a pas été payée : rien à rembourser.");

  const refundedCents = cents(Number(o.refunded_amount));
  const remaining = cents(Number(o.total)) - refundedCents;
  const amount = cents(amountEur);
  if (!Number.isFinite(amount) || amount < 1) throw new RefundError("Indiquez un montant à rembourser.");
  if (remaining < 1) throw new RefundError("Cette commande est déjà remboursée en totalité.");
  if (amount > remaining) throw new RefundError(`Vous ne pouvez pas rembourser plus de ${(remaining / 100).toFixed(2).replace(".", ",")} €.`);

  let stripeRefundId: string | null = null;
  if (o.source === "stripe") {
    const key = process.env.STRIPE_SECRET_KEY;
    if (!key) throw new RefundError("Stripe n'est pas configuré sur le site (STRIPE_SECRET_KEY).", 503);
    const stripe = new Stripe(key);
    try {
      let pi: string | null = o.stripe_payment_intent;
      if (!pi && o.stripe_session_id) {
        // Anciennes commandes : on retrouve le paiement à partir de la session Stripe.
        const s = await stripe.checkout.sessions.retrieve(o.stripe_session_id);
        pi = typeof s.payment_intent === "string" ? s.payment_intent : (s.payment_intent?.id ?? null);
        if (pi) await sb.from("orders").update({ stripe_payment_intent: pi }).eq("id", o.id);
      }
      if (!pi) throw new RefundError("Paiement Stripe introuvable pour cette commande.", 422);
      // La clé d'idempotence évite un double remboursement si on clique deux fois ou si la connexion saute.
      const r = await stripe.refunds.create(
        { payment_intent: pi, amount, reason: "requested_by_customer", metadata: { order_number: o.order_number, motif: reason.slice(0, 200) } },
        { idempotencyKey: `refund:${o.id}:${refundedCents}:${amount}` },
      );
      stripeRefundId = r.id;
    } catch (e) {
      if (e instanceof RefundError) throw e;
      console.error("Stripe refund :", e);
      throw new RefundError(`Stripe a refusé le remboursement : ${(e as Error).message}`, 502);
    }
  }
  // source « simulation » : commande de test, aucun paiement réel → on enregistre simplement.

  const newTotal = (refundedCents + amount) / 100;
  const full = refundedCents + amount >= cents(Number(o.total));
  const { error: e1 } = await sb.from("order_refunds").insert({ order_id: o.id, amount: amount / 100, reason: reason.slice(0, 300), stripe_refund_id: stripeRefundId });
  const { error: e2 } = await sb.from("orders").update({ refunded_amount: newTotal, refunded_at: new Date().toISOString(), ...(full ? { status: "refunded" } : {}) }).eq("id", o.id);
  if (e1 || e2) {
    console.error("Remboursement non enregistré :", e1 ?? e2);
    throw new RefundError("Le client a bien été remboursé, mais l'enregistrement a échoué. Rechargez la page : le montant se mettra à jour tout seul.", 500);
  }

  if (o.customer_email && mailConfigured) {
    const eur = (amount / 100).toLocaleString("fr-FR", { style: "currency", currency: "EUR" });
    void sendMail({
      to: o.customer_email,
      subject: `Votre remboursement – commande ${o.order_number}`,
      text: `Bonjour${o.customer_name ? ` ${o.customer_name}` : ""},\n\nNous venons de vous rembourser ${eur} pour votre commande ${o.order_number}.\nLe montant apparaît sur votre moyen de paiement sous 5 à 10 jours ouvrés, selon votre banque.\n\nÀ bientôt !`,
    }).catch((e) => console.error("Mail remboursement :", e));
  }

  const updated = await getOrder(o.id);
  if (!updated) throw new RefundError("Commande introuvable.", 404);
  return updated;
}

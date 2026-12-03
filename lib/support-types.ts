// Demandes des clients (remboursement, rétractation, garantie, livraison, contact) : types et textes partagés serveur / navigateur.

export const KINDS = ["remboursement", "retractation", "garantie", "livraison", "contact"] as const;
export type Kind = (typeof KINDS)[number];
export const isKind = (v: unknown): v is Kind => typeof v === "string" && (KINDS as readonly string[]).includes(v);

export const KIND_LABEL: Record<Kind, string> = {
  remboursement: "Remboursement",
  retractation: "Rétractation / retour",
  garantie: "Garantie légale",
  livraison: "Problème de livraison",
  contact: "Service client",
};
export const KIND_HINT: Record<Kind, string> = {
  remboursement: "Erreur de commande, commande en double…",
  retractation: "Vous changez d'avis : 14 jours après réception",
  garantie: "Défaut ou non-conformité : 2 ans après la livraison",
  livraison: "Colis non reçu, abîmé ou en retard",
  contact: "Une question, une remarque, autre chose",
};

export const STATUSES = ["new", "in_progress", "resolved", "rejected"] as const;
export type ReqStatus = (typeof STATUSES)[number];
/** Vu par le client. */
export const STATUS_CLIENT: Record<ReqStatus, string> = { new: "Reçue", in_progress: "En cours de traitement", resolved: "Traitée", rejected: "Refusée" };
/** Vu par l'admin. */
export const STATUS_ADMIN: Record<ReqStatus, string> = { new: "Nouvelle", in_progress: "En cours", resolved: "Traitée", rejected: "Refusée" };

export const REASONS: Record<Kind, string[]> = {
  remboursement: ["Erreur dans ma commande", "Commande passée en double", "Autre raison"],
  retractation: ["J'ai changé d'avis", "L'article ne me convient pas", "Autre raison"],
  garantie: ["Article défectueux", "Article non conforme à la description", "Article abîmé", "Pièce ou page manquante", "Autre raison"],
  livraison: ["Colis non reçu", "Colis abîmé", "Retard de livraison", "Problème avec le point relais", "Autre raison"],
  contact: [],
};

export type SupportMessage = { id: string; author: "customer" | "admin"; body: string; at: string };

/** Demande telle que la voit l'admin. */
export type SupportRequest = {
  id: string;
  number: string;
  kind: Kind;
  status: ReqStatus;
  userId: string | null;
  orderId: string | null;
  orderNumber: string;
  name: string;
  email: string;
  reason: string;
  items: string[];
  message: string;
  internalNote: string;
  createdAt: string;
  updatedAt: string;
  messages: SupportMessage[];
};
/** Demande telle que la voit le client (sans note interne). */
export type CustomerRequest = Omit<SupportRequest, "internalNote" | "userId" | "email" | "name">;

// ---------- Modèles d'e-mails ----------
export type EmailTemplate = { key: string; adminTo: string; notifyAdmin: boolean; sendCustomer: boolean; subject: string; body: string };

export const VARIABLES: { k: string; d: string }[] = [
  { k: "{prenom}", d: "prénom du client" },
  { k: "{numero}", d: "n° de la demande" },
  { k: "{commande}", d: "n° de la commande" },
  { k: "{type}", d: "type de demande" },
  { k: "{site}", d: "nom de la boutique" },
];

const SIGN = "\n\nÀ très vite,\nL'équipe {site}";
export const DEFAULT_TEMPLATES: Record<Kind, { subject: string; body: string }> = {
  remboursement: {
    subject: "Votre demande de remboursement {numero}",
    body: "Bonjour {prenom},\n\nNous avons bien reçu votre demande de remboursement pour la commande {commande} (demande n° {numero}).\nNous l'étudions et revenons vers vous très vite, en général sous 2 jours ouvrés." + SIGN,
  },
  retractation: {
    subject: "Votre demande de rétractation {numero}",
    body: "Bonjour {prenom},\n\nNous avons bien reçu votre demande de rétractation pour la commande {commande} (demande n° {numero}).\nNous vous écrivons sous 2 jours ouvrés pour vous indiquer comment nous retourner les articles. Le remboursement est ensuite effectué dans les délais légaux." + SIGN,
  },
  garantie: {
    subject: "Votre demande de garantie {numero}",
    body: "Bonjour {prenom},\n\nNous avons bien reçu votre demande au titre de la garantie légale pour la commande {commande} (demande n° {numero}).\nPour aller plus vite, vous pouvez répondre à cet e-mail avec une ou deux photos du problème. Nous revenons vers vous sous 2 jours ouvrés avec une solution (réparation, remplacement ou remboursement)." + SIGN,
  },
  livraison: {
    subject: "Votre signalement de livraison {numero}",
    body: "Bonjour {prenom},\n\nNous avons bien reçu votre signalement concernant la livraison de la commande {commande} (demande n° {numero}).\nNous vérifions auprès du transporteur et revenons vers vous sous 2 jours ouvrés." + SIGN,
  },
  contact: {
    subject: "Nous avons bien reçu votre message {numero}",
    body: "Bonjour {prenom},\n\nMerci pour votre message (n° {numero}). Nous vous répondons très vite, en général sous 2 jours ouvrés." + SIGN,
  },
};

/** Remplace {prenom}, {numero}… dans un texte. Les variables inconnues sont laissées telles quelles. */
export function fillTemplate(text: string, vars: Record<string, string>): string {
  return text.replace(/\{(\w+)\}/g, (m, k: string) => (k in vars ? vars[k] : m));
}

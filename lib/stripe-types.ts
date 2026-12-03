// Types partagés entre la route /api/admin/stripe (serveur) et le panneau (navigateur). Montants en euros.

export type StripeTx = {
  id: string;
  at: string;
  /** payment | refund | dispute | fee | other */
  kind: "payment" | "refund" | "dispute" | "fee" | "other";
  label: string;
  gross: number;
  fee: number;
  net: number;
  /** Date à laquelle ces fonds deviennent disponibles pour un virement. */
  availableOn: string;
  order: { id: string; number: string; name: string } | null;
};

export type StripePayout = {
  id: string;
  amount: number;
  status: "paid" | "pending" | "in_transit" | "canceled" | "failed";
  created: string;
  arrival: string;
  method: string;
  bank: string;
  automatic: boolean;
};

export type StripeSummary = {
  /** Total encaissé (avant frais et remboursements). */
  gross: number;
  paymentCount: number;
  refunds: number;
  refundCount: number;
  /** Frais Stripe prélevés sur les paiements (jamais restitués, même après remboursement). */
  fees: number;
  /** Litiges, ajustements, autres frais Stripe. */
  other: number;
  /** Ce qui reste vraiment = encaissé − remboursements − frais − autres. */
  net: number;
};

export type StripeData = {
  livemode: boolean;
  balance: { available: number; pending: number };
  /** Ex. « Virement automatique chaque jour, 2 jours après le paiement » (null si non lisible). */
  schedule: string | null;
  summary: StripeSummary;
  /** Frais Stripe perdus sur des commandes remboursées en totalité (absent en mode léger). */
  feesLostOnRefunds?: number;
  nextPayout: StripePayout | null;
  /** Total déjà arrivé en banque sur la période (absent en mode léger). */
  paidOut?: number;
  payouts?: StripePayout[];
  transactions?: StripeTx[];
  /** true = trop de mouvements sur la période : les totaux sont partiels, choisir une période plus courte. */
  truncated: boolean;
};

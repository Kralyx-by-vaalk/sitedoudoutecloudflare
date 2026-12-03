// Commande telle que la voit le client dans « Mon compte » : types et petits calculs partagés. Aucune donnée interne (note, etc.).
import type { OrderStatus } from "./orders";
import type { CartLine } from "@/components/CartProvider";

export type CustomerOrderItem = {
  name: string;
  qty: number;
  unit: number;
  details: string[];
  personalized: boolean;
  /** Ligne prête à remettre dans le panier (null = article plus disponible). */
  reorder: Omit<CartLine, "id" | "qty"> | null;
};

export type CustomerOrder = {
  id: string;
  number: string;
  status: OrderStatus;
  createdAt: string;
  paidAt: string | null;
  preparingAt: string | null;
  shippedAt: string | null;
  deliveredAt: string | null;
  items: CustomerOrderItem[];
  subtotal: number;
  shipping: number;
  total: number;
  refunded: number;
  refunds: { amount: number; at: string }[];
  carrier: string;
  tracking: string;
  trackingUrl: string;
  relay: { name: string; address: string; zip: string; city: string } | null;
  requests: { id: string; number: string; kind: string; status: string }[];
  /** Ce que le client peut faire maintenant. */
  can: {
    cancel: boolean;
    refund: boolean;
    withdraw: boolean;
    delivery: boolean;
    warranty: boolean;
  };
  /** Dernier jour pour se rétracter (livrée seulement) et pour la garantie légale. */
  withdrawUntil: string | null;
  warrantyUntil: string | null;
};

export const WITHDRAW_DAYS = 14;
export const WARRANTY_YEARS = 2;

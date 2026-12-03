import type { CartLine } from "@/components/CartProvider";

export type OrderLine = Pick<CartLine, "id" | "name" | "qty" | "price" | "details">;
import { SITE } from "./site";

export type Order = {
  number: string;
  date: string;
  lines: OrderLine[];
  subtotal: number;
  shipping: number;
  carrier?: string;
  total: number;
  customer: { nom: string; email: string; adresse: string; note: string; tel?: string }; // adresse = point relais
};

const KEY = "derniere-commande";

export const shippingFor = (subtotal: number) => (subtotal >= SITE.freeShippingFrom ? 0 : SITE.shippingFee);

export function newOrderNumber() {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let s = "";
  for (let i = 0; i < 6; i++) s += chars[Math.floor(Math.random() * chars.length)];
  return `EDEN-${s}`;
}

export function saveOrder(o: Order) {
  try {
    localStorage.setItem(KEY, JSON.stringify(o));
  } catch {}
}

export function loadOrder(): Order | null {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as Order) : null;
  } catch {
    return null;
  }
}

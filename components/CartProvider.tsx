"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import type { Shape, Tint } from "@/lib/themes";

export type CartLine = { id: string; slug: string; name: string; price: number; qty: number; tint: Tint; shape: Shape; image?: string; details: string[] };
type NewLine = Omit<CartLine, "id" | "qty">;

type Cart = {
  lines: CartLine[];
  count: number;
  subtotal: number;
  open: boolean;
  setOpen: (v: boolean) => void;
  add: (l: NewLine, qty?: number) => void;
  setQty: (id: string, qty: number) => void;
  remove: (id: string) => void;
  clear: () => void;
};

const Ctx = createContext<Cart | null>(null);
const KEY = "panier-v1";

export function useCart() {
  const c = useContext(Ctx);
  if (!c) throw new Error("useCart doit être utilisé dans CartProvider");
  return c;
}

export default function CartProvider({ children }: { children: ReactNode }) {
  const [lines, setLines] = useState<CartLine[]>([]);
  const [open, setOpen] = useState(false);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) setLines(JSON.parse(raw) as CartLine[]);
    } catch {}
    setLoaded(true);
  }, []);

  useEffect(() => {
    if (!loaded) return;
    try {
      localStorage.setItem(KEY, JSON.stringify(lines));
    } catch {}
  }, [lines, loaded]);

  const add = useCallback((l: NewLine, qty = 1) => {
    const id = `${l.slug}|${l.details.join("|")}`;
    setLines((cur) => (cur.some((x) => x.id === id) ? cur.map((x) => (x.id === id ? { ...x, qty: x.qty + qty, image: l.image ?? x.image } : x)) : [...cur, { ...l, id, qty }]));
  }, []);
  const setQty = useCallback((id: string, qty: number) => setLines((cur) => (qty <= 0 ? cur.filter((x) => x.id !== id) : cur.map((x) => (x.id === id ? { ...x, qty } : x)))), []);
  const remove = useCallback((id: string) => setLines((cur) => cur.filter((x) => x.id !== id)), []);
  const clear = useCallback(() => setLines([]), []);

  const value = useMemo<Cart>(
    () => ({ lines, count: lines.reduce((n, l) => n + l.qty, 0), subtotal: lines.reduce((n, l) => n + l.qty * l.price, 0), open, setOpen, add, setQty, remove, clear }),
    [lines, open, add, setQty, remove, clear],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

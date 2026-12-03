"use client";

import { useEffect, useState } from "react";
import { useCart } from "./CartProvider";
import type { ShippingOption } from "@/lib/shipping";

/** Prix et livraison recalculés par le serveur à partir du panier (jamais repris du navigateur). */
export function useQuote() {
  const { lines: cartLines, subtotal: cartSubtotal } = useCart();
  const [opts, setOpts] = useState<ShippingOption[] | null>(null); // null = calcul en cours
  const [units, setUnits] = useState<number[] | null>(null);
  const [err, setErr] = useState("");

  const lines = units && units.length === cartLines.length ? cartLines.map((l, i) => ({ ...l, price: units[i] })) : cartLines;
  const subtotal = units && units.length === cartLines.length ? lines.reduce((n, l) => n + l.price * l.qty, 0) : cartSubtotal;
  const key = JSON.stringify(cartLines.map((l) => [l.slug, l.qty, l.details]));

  useEffect(() => {
    if (cartLines.length === 0) return;
    let off = false;
    setOpts(null);
    setErr("");
    fetch("/api/shipping/quote", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ lines: cartLines.map((l) => ({ slug: l.slug, qty: l.qty, details: l.details })) }) })
      .then(async (r) => ({ ok: r.ok, d: (await r.json().catch(() => ({}))) as { options?: ShippingOption[]; units?: number[]; error?: string } }))
      .then(({ ok, d }) => {
        if (off) return;
        if (!ok || !d.options) {
          setErr(d.error ?? "Impossible de calculer la livraison.");
          setOpts([]);
          return;
        }
        setUnits(d.units ?? null);
        setOpts(d.options);
      })
      .catch(() => {
        if (off) return;
        setErr("Impossible de calculer la livraison.");
        setOpts([]);
      });
    return () => {
      off = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  return { cartLines, lines, subtotal, opts, err };
}

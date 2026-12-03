"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { StripeData } from "@/lib/stripe-types";

/** Solde, virements et mouvements Stripe. `light` = totaux seulement (tableau de bord). Actualisé toutes les 60 s quand l'onglet est visible. */
export function useStripe(fromMs: number | null, light: boolean) {
  const [data, setData] = useState<StripeData | null>(null);
  const [err, setErr] = useState("");
  const [loading, setLoading] = useState(true);
  const seq = useRef(0);

  const load = useCallback(async () => {
    const n = ++seq.current;
    setLoading(true);
    try {
      const q = new URLSearchParams();
      if (fromMs) q.set("from", String(fromMs));
      if (light) q.set("light", "1");
      const r = await fetch(`/api/admin/stripe?${q}`, { cache: "no-store" });
      const d = await r.json().catch(() => ({}));
      if (n !== seq.current) return; // une lecture plus récente est partie entre-temps
      if (!r.ok) throw new Error(d.error ?? "Impossible de lire Stripe.");
      setData(d);
      setErr("");
    } catch (e) {
      if (n === seq.current) setErr((e as Error).message || "Impossible de lire Stripe.");
    }
    if (n === seq.current) setLoading(false);
  }, [fromMs, light]);

  useEffect(() => {
    void load();
    const t = setInterval(() => document.visibilityState === "visible" && void load(), 60000);
    return () => clearInterval(t);
  }, [load]);

  return { data, err, loading, reload: load };
}

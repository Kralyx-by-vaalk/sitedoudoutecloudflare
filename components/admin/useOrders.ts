"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import type { AdminOrder } from "@/lib/orders";

/** Commandes partagées par tout le panneau (tableau de bord, commandes, clients). Actualisées toutes les 30 s quand l'onglet est visible. */
export function useOrders() {
  const router = useRouter();
  const [orders, setOrders] = useState<AdminOrder[] | null>(null);
  const [err, setErr] = useState("");
  /** > 0 pendant un envoi au serveur : on ne remplace pas l'écran par une lecture plus ancienne. */
  const inflight = useRef(0);

  const load = useCallback(async () => {
    try {
      const r = await fetch("/api/admin/orders", { cache: "no-store" });
      if (r.status === 401) return router.refresh();
      const d = await r.json();
      if (!r.ok) throw new Error(d.error);
      if (inflight.current === 0) setOrders(d.orders);
      setErr("");
    } catch (e) {
      setErr((e as Error).message || "Impossible de charger les commandes.");
    }
  }, [router]);

  useEffect(() => {
    void load();
    const t = setInterval(() => document.visibilityState === "visible" && void load(), 30000);
    const v = () => document.visibilityState === "visible" && void load();
    document.addEventListener("visibilitychange", v);
    return () => {
      clearInterval(t);
      document.removeEventListener("visibilitychange", v);
    };
  }, [load]);

  return { orders, setOrders, err, load, inflight };
}
export type OrdersStore = ReturnType<typeof useOrders>;

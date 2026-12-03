"use client";

import { useCallback, useEffect, useState } from "react";
import type { CustomerOrder } from "@/lib/customer-types";
import type { CustomerRequest } from "@/lib/support-types";

/** Commandes et demandes du client, chargées une fois pour tout « Mon compte » (et rechargeables après une action). */
export function useAccountData(enabled: boolean) {
  const [orders, setOrders] = useState<CustomerOrder[] | null>(null);
  const [requests, setRequests] = useState<CustomerRequest[] | null>(null);
  const [err, setErr] = useState("");

  const load = useCallback(async () => {
    try {
      const [o, r] = await Promise.all([fetch("/api/account/orders", { cache: "no-store" }), fetch("/api/account/requests", { cache: "no-store" })]);
      const od = await o.json().catch(() => ({}));
      const rd = await r.json().catch(() => ({}));
      if (!o.ok) throw new Error(od.error ?? "Impossible de charger vos commandes.");
      setOrders(od.orders);
      setRequests(r.ok ? rd.requests : []);
      setErr("");
    } catch (e) {
      setErr((e as Error).message || "Impossible de charger vos commandes.");
    }
  }, []);

  useEffect(() => {
    if (enabled) void load();
  }, [enabled, load]);

  // Mise à jour discrète (sans écran de chargement) : toutes les 45 s et au retour sur l'onglet, pour voir une réponse ou un changement de statut sans recharger.
  useEffect(() => {
    if (!enabled) return;
    const tick = () => document.visibilityState === "visible" && void load();
    const id = setInterval(tick, 45_000);
    document.addEventListener("visibilitychange", tick);
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", tick);
    };
  }, [enabled, load]);

  return { orders, setOrders, requests, setRequests, err, load };
}
export type AccountData = ReturnType<typeof useAccountData>;

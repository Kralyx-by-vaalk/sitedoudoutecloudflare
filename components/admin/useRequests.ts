"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import type { SupportRequest } from "@/lib/support-types";

/** Demandes des clients, partagées par le panneau (pastille « Demandes » + écran). Actualisées toutes les 30 s quand l'onglet est visible. */
export function useRequests() {
  const router = useRouter();
  const [requests, setRequests] = useState<SupportRequest[] | null>(null);
  const [err, setErr] = useState("");
  const inflight = useRef(0);

  const load = useCallback(async () => {
    try {
      const r = await fetch("/api/admin/requests", { cache: "no-store" });
      if (r.status === 401) return router.refresh();
      const d = await r.json();
      if (!r.ok) throw new Error(d.error);
      if (inflight.current === 0) setRequests(d.requests);
      setErr("");
    } catch (e) {
      setErr((e as Error).message || "Impossible de charger les demandes.");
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

  return { requests, setRequests, err, load, inflight };
}
export type RequestsStore = ReturnType<typeof useRequests>;

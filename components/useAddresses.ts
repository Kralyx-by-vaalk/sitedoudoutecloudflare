"use client";

import { useCallback, useEffect, useState } from "react";
import { useAuth } from "./AuthProvider";
import type { SavedAddress } from "@/lib/relay";

/** Carnet d'adresses du client connecté. `list` = null tant que ça charge ; [] pour un invité. Par défaut d'abord. */
export function useAddresses() {
  const { user, ready } = useAuth();
  const [list, setList] = useState<SavedAddress[] | null>(null);
  const [error, setError] = useState("");

  const reload = useCallback(async () => {
    try {
      const r = await fetch("/api/account/addresses", { cache: "no-store" });
      const d = (await r.json()) as { addresses?: SavedAddress[]; error?: string };
      if (!r.ok) throw new Error(d.error);
      setList(d.addresses ?? []);
      setError("");
    } catch {
      setList([]);
      setError("Impossible de charger vos adresses.");
    }
  }, []);

  useEffect(() => {
    if (!ready) return;
    if (!user) return setList([]);
    void reload();
  }, [ready, user, reload]);

  /** Appel d'écriture : renvoie le carnet mis à jour, ou le message d'erreur. */
  const call = useCallback(async (method: "POST" | "PATCH" | "DELETE", body?: Record<string, unknown>, query = ""): Promise<string | null> => {
    try {
      const r = await fetch(`/api/account/addresses${query}`, { method, headers: { "Content-Type": "application/json" }, body: body ? JSON.stringify(body) : undefined });
      const d = (await r.json().catch(() => ({}))) as { addresses?: SavedAddress[]; error?: string };
      if (!r.ok) return d.error ?? "Une erreur est survenue.";
      if (d.addresses) setList(d.addresses);
      return null;
    } catch {
      return "Connexion impossible. Réessayez.";
    }
  }, []);

  return { list, setList, error, reload, call };
}

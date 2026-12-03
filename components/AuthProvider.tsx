"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import type { AccountUser } from "@/app/api/account/route";

type Auth = { user: AccountUser | null; ready: boolean; configured: boolean; refresh: () => Promise<void>; setUser: (u: AccountUser | null) => void };
const Ctx = createContext<Auth | null>(null);

export const useAuth = () => {
  const c = useContext(Ctx);
  if (!c) throw new Error("useAuth doit être utilisé dans AuthProvider");
  return c;
};

/** Appel de l'API des comptes. Renvoie { ok, data } ; data.error contient le message à afficher. */
export async function accountApi<T = Record<string, unknown>>(action: string, body: Record<string, unknown> = {}) {
  try {
    const r = await fetch("/api/account", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action, ...body }) });
    const data = (await r.json().catch(() => ({}))) as T & { error?: string };
    return { ok: r.ok, data };
  } catch {
    return { ok: false, data: { error: "Connexion impossible. Réessayez." } as T & { error?: string } };
  }
}

export default function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AccountUser | null>(null);
  const [ready, setReady] = useState(false);
  const [configured, setConfigured] = useState(true);

  const refresh = useCallback(async () => {
    try {
      const d = (await (await fetch("/api/account", { cache: "no-store" })).json()) as { configured: boolean; user: AccountUser | null };
      setConfigured(d.configured);
      setUser(d.user);
    } catch {}
    setReady(true);
  }, []);
  useEffect(() => {
    refresh();
  }, [refresh]);

  const value = useMemo(() => ({ user, ready, configured, refresh, setUser }), [user, ready, configured, refresh]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

// Client connecté, vu du serveur. ⚠️ Serveur uniquement.
import { supabaseConfigured } from "./supabase";
import { authClient } from "./supabase-auth";

export type CustomerSession = { userId: string; email: string; name: string; /** e-mail confirmé : seulement alors on rattache à son compte les commandes passées sans compte avec la même adresse. */ verified: boolean };

export async function customerSession(): Promise<CustomerSession | null> {
  if (!supabaseConfigured) return null;
  try {
    const { data } = await (await authClient()).auth.getUser();
    const u = data.user;
    if (!u?.email) return null;
    const m = u.user_metadata ?? {};
    const name = [m.prenom ?? m.given_name, m.nom ?? m.family_name].filter((x) => typeof x === "string" && x).join(" ") || (typeof m.full_name === "string" ? m.full_name : typeof m.name === "string" ? m.name : "") || u.email.split("@")[0];
    return { userId: u.id, email: u.email.trim().toLowerCase(), name: name.slice(0, 120), verified: Boolean(u.email_confirmed_at) };
  } catch {
    return null;
  }
}

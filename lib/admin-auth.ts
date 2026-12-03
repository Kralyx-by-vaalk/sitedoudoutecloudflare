// Connexion admin = Supabase Auth (e-mail + mot de passe) + présence dans la table admin_users (fonction SQL is_admin()).
import { authClient } from "./supabase-auth";
import { supabaseConfigured } from "./supabase";

export async function isAdmin(): Promise<boolean> {
  if (!supabaseConfigured) return false;
  try {
    const sb = await authClient();
    const { data } = await sb.auth.getUser(); // vérifie le jeton auprès de Supabase (pas seulement le cookie)
    if (!data.user) return false;
    const { data: ok } = await sb.rpc("is_admin");
    return ok === true;
  } catch {
    return false;
  }
}

// Client Supabase lié à la session (cookies) de la personne connectée : sert au login admin. ⚠️ Serveur uniquement.
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { NOT_CONFIGURED, SUPABASE_ANON_KEY, SUPABASE_URL } from "./supabase";

export async function authClient() {
  if (!SUPABASE_URL || !SUPABASE_ANON_KEY) throw new Error(NOT_CONFIGURED);
  const store = await cookies();
  return createServerClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    cookies: {
      getAll: () => store.getAll(),
      setAll: (list) => {
        // Dans un composant serveur, écrire un cookie est interdit : le middleware s'en charge (voir middleware.ts).
        try {
          for (const { name, value, options } of list) store.set(name, value, options);
        } catch {}
      },
    },
  });
}

/** Identifiant du client connecté (vérifié auprès de Supabase), ou undefined pour un invité / si Supabase n'est pas configuré. */
export async function currentUserId(): Promise<string | undefined> {
  try {
    const { data } = await (await authClient()).auth.getUser();
    return data.user?.id;
  } catch {
    return undefined;
  }
}

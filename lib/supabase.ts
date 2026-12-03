// Clients Supabase côté serveur. ⚠️ Ne jamais importer ce fichier dans un composant "use client".
//  - publicClient() : clé anon, soumis à la RLS (lecture du catalogue public).
//  - adminClient()  : clé service role, contourne la RLS. À n'utiliser qu'APRÈS avoir vérifié isAdmin() (ou pour Stripe / contact).
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

export const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
export const SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

/** false = variables absentes (ex. dev local sans .env.local) : le site s'affiche avec le catalogue de départ, l'admin est fermé. */
export const supabaseConfigured = Boolean(SUPABASE_URL && SUPABASE_ANON_KEY);
export const NOT_CONFIGURED = "Supabase n'est pas configuré : ajoutez NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY et SUPABASE_SERVICE_ROLE_KEY.";

const opts = { auth: { persistSession: false, autoRefreshToken: false } } as const;
let pub: SupabaseClient | undefined;
let adm: SupabaseClient | undefined;

export function publicClient(): SupabaseClient {
  if (!SUPABASE_URL || !SUPABASE_ANON_KEY) throw new Error(NOT_CONFIGURED);
  return (pub ??= createClient(SUPABASE_URL, SUPABASE_ANON_KEY, opts));
}

export function adminClient(): SupabaseClient {
  // Lu à chaque appel (et non au chargement du module) : sur Cloudflare Workers, les secrets ne sont disponibles qu'au moment d'une requête.
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  const url = SUPABASE_URL ?? process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!url) throw new Error("NEXT_PUBLIC_SUPABASE_URL est absente. " + NOT_CONFIGURED);
  if (!serviceKey) throw new Error("SUPABASE_SERVICE_ROLE_KEY est absente du Worker. " + NOT_CONFIGURED);
  return (adm ??= createClient(url, serviceKey, opts));
}

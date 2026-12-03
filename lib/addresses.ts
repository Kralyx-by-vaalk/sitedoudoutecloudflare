// Carnet d'adresses (points relais) des clients. ⚠️ Fichier réservé au serveur.
// Deux façons de l'utiliser : avec la session du client (authClient, la RLS limite à ses lignes) pour la page « Mon compte »,
// ou avec la service role (adminClient + userId) pour l'enregistrement automatique après une commande.
import type { SupabaseClient } from "@supabase/supabase-js";
import { sameRelay, type RelayPoint, type SavedAddress } from "./relay";
import { adminClient } from "./supabase";

export const MAX_ADDRESSES = 10;

type Row = { id: string; label: string; relay_id: string; name: string; address: string; zip: string; city: string; is_default: boolean; last_used_at: string | null; created_at: string; user_id?: string };

const toRelay = (r: Row): RelayPoint => ({ id: r.relay_id, name: r.name, address: r.address, zip: r.zip, city: r.city, country: "FR" });
const toSaved = (r: Row): SavedAddress => ({ id: r.id, label: r.label, relay: toRelay(r), isDefault: r.is_default });

/** Par défaut d'abord, puis le plus récemment utilisé. */
const order = (a: Row, b: Row) =>
  Number(b.is_default) - Number(a.is_default) ||
  new Date(b.last_used_at ?? b.created_at).getTime() - new Date(a.last_used_at ?? a.created_at).getTime();

async function rows(sb: SupabaseClient, userId?: string): Promise<Row[]> {
  let q = sb.from("customer_addresses").select("*");
  if (userId) q = q.eq("user_id", userId);
  const { data, error } = await q;
  if (error) throw new Error(error.message);
  return (data as Row[]).sort(order);
}

export async function listAddresses(sb: SupabaseClient, userId?: string): Promise<SavedAddress[]> {
  return (await rows(sb, userId)).map(toSaved);
}

/**
 * Enregistre un point relais dans le carnet (ou le retrouve s'il y est déjà). Le tout premier devient « par défaut ».
 * Si le carnet est plein, le point relais le moins utilisé (hors « par défaut ») est remplacé.
 */
export async function saveRelay(sb: SupabaseClient, userId: string, relay: RelayPoint, opts: { label?: string; used?: boolean } = {}): Promise<SavedAddress> {
  const all = await rows(sb, userId);
  const found = all.find((r) => sameRelay(toRelay(r), relay));
  if (found) {
    const up: Record<string, unknown> = {};
    if (opts.used) up.last_used_at = new Date().toISOString();
    if (opts.label) up.label = opts.label;
    if (Object.keys(up).length) {
      const { error } = await sb.from("customer_addresses").update(up).eq("id", found.id).eq("user_id", userId);
      if (error) throw new Error(error.message);
    }
    return toSaved({ ...found, label: opts.label ?? found.label });
  }

  if (all.length >= MAX_ADDRESSES) {
    const lru = all.filter((r) => !r.is_default).sort((a, b) => new Date(a.last_used_at ?? a.created_at).getTime() - new Date(b.last_used_at ?? b.created_at).getTime())[0];
    if (!lru) throw new Error("Carnet plein.");
    await sb.from("customer_addresses").delete().eq("id", lru.id).eq("user_id", userId);
  }

  const base = {
    user_id: userId, label: (opts.label || `Point relais ${relay.city}`).slice(0, 40), relay_id: relay.id ?? "",
    name: relay.name, address: relay.address, zip: relay.zip, city: relay.city,
    last_used_at: opts.used ? new Date().toISOString() : null,
  };
  const ins = (isDefault: boolean) => sb.from("customer_addresses").insert({ ...base, is_default: isDefault }).select("*").single();
  let r = await ins(all.length === 0);
  if (r.error?.code === "23505") r = await ins(false); // deux commandes en même temps : l'autre a pris la place de « par défaut »
  if (r.error || !r.data) throw new Error(r.error?.message ?? "Enregistrement impossible.");
  return toSaved(r.data as Row);
}

/** Après la suppression d'une adresse « par défaut », la plus récemment utilisée prend le relais. */
export async function promoteDefault(sb: SupabaseClient): Promise<void> {
  const left = await rows(sb);
  if (left.length === 0 || left.some((r) => r.is_default)) return;
  await sb.rpc("set_default_address", { p_id: left[0].id });
}

const validTel = (t: string) => /^[+\d][\d\s.()-]{7,19}$/.test(t) && t.replace(/\D/g, "").length >= 9;

/**
 * Appelé après une commande payée par un client connecté : mémorise son point relais et complète son profil
 * (prénom, nom, téléphone) uniquement là où il était vide. Ne lève jamais d'erreur : la commande, elle, est déjà enregistrée.
 */
export async function rememberCustomer(userId: string, c: { prenom?: string; nom?: string; tel?: string }, relay: RelayPoint | null): Promise<void> {
  try {
    const sb = adminClient();
    const { data } = await sb.auth.admin.getUserById(userId);
    const m = (data.user?.user_metadata ?? {}) as Record<string, unknown>;
    const has = (...keys: string[]) => keys.some((k) => typeof m[k] === "string" && (m[k] as string).trim() !== "");
    const patch: Record<string, string> = {};
    if (!has("prenom", "given_name", "full_name", "name") && c.prenom) patch.prenom = c.prenom.slice(0, 60);
    if (!has("nom", "family_name") && !has("full_name", "name") && c.nom) patch.nom = c.nom.slice(0, 60);
    if (!has("tel") && c.tel && validTel(c.tel)) patch.tel = c.tel.slice(0, 20);
    if (Object.keys(patch).length) await sb.auth.admin.updateUserById(userId, { user_metadata: { ...m, ...patch } });
    if (relay) await saveRelay(sb, userId, relay, { used: true });
  } catch (e) {
    console.error("Mémorisation du client impossible :", e);
  }
}

// Stockage Supabase : produits, livraison, réglages. ⚠️ Fichier réservé au serveur.
// Lectures publiques (pages du site) : clé anon + RLS, mises en cache 60 s (tag "catalog", vidé à chaque enregistrement dans /admin).
// Lectures/écritures admin : clé service role (après isAdmin() dans les routes).
import { unstable_cache } from "next/cache";
import { SEED_BOOKLET, type BookletCatalog, type Cover, type CustomCover, type Gender, type NamePos, type Sheet } from "./booklet";
import type { BookletKind } from "./booklet-validate";
import { SEED_ITEMS, type AgeBand, type Collection, type Item } from "./catalog";
import { DEFAULT_SETTINGS, type ShopSettings } from "./settings";
import { DEFAULT_SHIPPING, type ShippingConfig } from "./shipping";
import { adminClient, publicClient, supabaseConfigured } from "./supabase";
import type { SupabaseClient } from "@supabase/supabase-js";
import { tintOf } from "./booklet-validate";
import type { Shape, Tint } from "./themes";

export const CATALOG_TAG = "catalog";
const CACHE = { tags: [CATALOG_TAG], revalidate: 60 };

// ---------- Produits ----------
type ProductRow = {
  slug: string; name: string; blurb: string | null; description: string | null;
  price: number | string; old_price: number | string | null; weight_g: number | null;
  collection: Collection; grp: string | null; ages: AgeBand[] | null; topics: string[] | null; images: string[] | null;
  tint: Tint; shape: Shape; published: boolean; featured: boolean; perso: boolean; format: boolean; custom: boolean;
};

const rowToItem = (r: ProductRow): Item => ({
  slug: r.slug, name: r.name, blurb: r.blurb ?? "",
  description: r.description ?? undefined,
  from: Number(r.price),
  oldPrice: r.old_price == null ? undefined : Number(r.old_price),
  weight: r.weight_g ?? undefined,
  collection: r.collection, group: r.grp ?? undefined,
  ages: r.ages ?? [], topics: r.topics ?? [], images: r.images ?? [],
  tint: r.tint, shape: r.shape,
  published: r.published, featured: r.featured, perso: r.perso, format: r.format,
  ...(r.custom ? { custom: true } : {}),
});

const itemToRow = (i: Item) => ({
  slug: i.slug, name: i.name, blurb: i.blurb, description: i.description ?? null,
  price: i.from, old_price: i.oldPrice ?? null, weight_g: i.weight ?? null,
  collection: i.collection, grp: i.group ?? null,
  ages: i.ages ?? [], topics: i.topics ?? [], images: i.images ?? [],
  tint: i.tint, shape: i.shape,
  published: i.published !== false, featured: !!i.featured, perso: !!i.perso, format: !!i.format, custom: !!i.custom,
});

/** Tous les produits (y compris masqués), toujours à jour. Pour l'admin et le calcul du panier. */
export async function getItems(): Promise<Item[]> {
  if (!supabaseConfigured) return SEED_ITEMS;
  const { data, error } = await adminClient().from("products").select("*").order("sort_order").order("created_at");
  if (error) throw new Error(`Lecture des produits impossible : ${error.message}`);
  return (data as ProductRow[]).map(rowToItem);
}

const publicItemsCached = unstable_cache(
  async () => {
    const { data, error } = await publicClient().from("products").select("*").eq("published", true).order("sort_order").order("created_at");
    if (error) throw new Error(error.message);
    return (data as ProductRow[]).map(rowToItem);
  },
  ["public-items"],
  CACHE,
);

/** Ce que voient les clients. Si Supabase est injoignable : le catalogue de départ plutôt qu'un site vide. */
export async function getPublicItems(): Promise<Item[]> {
  if (!supabaseConfigured) return SEED_ITEMS.filter((p) => p.published !== false);
  try {
    return await publicItemsCached();
  } catch (e) {
    console.error("getPublicItems :", e);
    return SEED_ITEMS.filter((p) => p.published !== false);
  }
}

/** Crée (originalSlug = null) ou modifie un produit. Lève "SLUG_TAKEN" si l'adresse existe déjà. */
export async function upsertItem(item: Item, originalSlug: string | null): Promise<void> {
  const sb = adminClient();
  if (originalSlug) {
    const { error } = await sb.from("products").update(itemToRow(item)).eq("slug", originalSlug);
    if (error) throw error.code === "23505" ? new Error("SLUG_TAKEN") : new Error(error.message);
    return;
  }
  const { data: last } = await sb.from("products").select("sort_order").order("sort_order", { ascending: false }).limit(1).maybeSingle();
  const { error } = await sb.from("products").insert({ ...itemToRow(item), sort_order: (last?.sort_order ?? -1) + 1 });
  if (error) throw error.code === "23505" ? new Error("SLUG_TAKEN") : new Error(error.message);
}

export async function deleteItem(slug: string): Promise<void> {
  const { error } = await adminClient().from("products").delete().eq("slug", slug);
  if (error) throw new Error(error.message);
}

// ---------- Livraison ----------
type CarrierRow = {
  id: string; name: string; delay: string | null; enabled: boolean; free_from: number | string | null;
  shipping_tiers: { id: string; max_kg: number | string; price: number | string }[] | null;
};

const shippingCached = unstable_cache(
  async (): Promise<ShippingConfig> => {
    const sb = publicClient();
    const [c, s] = await Promise.all([
      sb.from("shipping_carriers").select("id,name,delay,enabled,free_from,shipping_tiers(id,max_kg,price)").order("sort_order"),
      sb.from("shop_settings").select("packaging_g").eq("id", 1).maybeSingle(),
    ]);
    if (c.error) throw new Error(c.error.message);
    if (s.error) throw new Error(s.error.message);
    return {
      packagingG: s.data?.packaging_g ?? 0,
      carriers: (c.data as unknown as CarrierRow[]).map((r) => ({
        id: r.id, name: r.name, delay: r.delay ?? "", enabled: r.enabled,
        freeFrom: r.free_from == null ? null : Number(r.free_from),
        tiers: (r.shipping_tiers ?? []).map((t) => ({ id: t.id, maxKg: Number(t.max_kg), price: Number(t.price) })).sort((a, b) => a.maxKg - b.maxKg),
      })),
    };
  },
  ["shipping"],
  CACHE,
);

export async function getShipping(): Promise<ShippingConfig> {
  if (!supabaseConfigured) return DEFAULT_SHIPPING;
  try {
    return await shippingCached();
  } catch (e) {
    console.error("getShipping :", e);
    return DEFAULT_SHIPPING;
  }
}

/** Remplace toute la configuration de livraison en une seule transaction (fonction SQL save_shipping). */
export async function saveShipping(config: ShippingConfig): Promise<void> {
  const { error } = await adminClient().rpc("save_shipping", { p_carriers: config.carriers, p_packaging: config.packagingG });
  if (error) throw new Error(error.message);
}

// ---------- Réglages (suppléments + dernière page du livret) ----------
const settingsCached = unstable_cache(
  async (): Promise<ShopSettings> => {
    // select("*") : fonctionne aussi tant que les nouvelles colonnes (dernière page) n'ont pas été ajoutées par schema.sql.
    const { data, error } = await publicClient().from("shop_settings").select("*").eq("id", 1).maybeSingle();
    if (error) throw new Error(error.message);
    if (!data) return DEFAULT_SETTINGS;
    return {
      readyToUseExtra: Number(data.ready_to_use_extra),
      giftWrapPrice: Number(data.gift_wrap_price),
      backText: typeof data.booklet_back_text === "string" ? data.booklet_back_text : DEFAULT_SETTINGS.backText,
      backTint: tintOf(data.booklet_back_tint) ?? DEFAULT_SETTINGS.backTint,
    };
  },
  ["settings"],
  CACHE,
);

export async function getSettings(): Promise<ShopSettings> {
  if (!supabaseConfigured) return DEFAULT_SETTINGS;
  try {
    return await settingsCached();
  } catch (e) {
    console.error("getSettings :", e);
    return DEFAULT_SETTINGS;
  }
}

/** Enregistre les réglages (les autres colonnes de la ligne, comme le poids de l'emballage, ne sont pas touchées). */
export async function saveSettings(s: ShopSettings): Promise<void> {
  const { error } = await adminClient().from("shop_settings").upsert(
    { id: 1, ready_to_use_extra: s.readyToUseExtra, gift_wrap_price: s.giftWrapPrice, booklet_back_text: s.backText, booklet_back_tint: s.backTint },
    { onConflict: "id" },
  );
  if (error) throw new Error(error.message);
}

// ---------- Configurateur de livrets : couvertures, couvertures sur mesure, pages ----------
type CoverRow = {
  id: string; name: string; gender: Gender; price: number | string; theme: string; name_pos: NamePos; image: string | null;
  is_custom: boolean; description: string | null; ask_theme?: boolean | null; published: boolean; sort_order: number;
};
type SheetRow = {
  id: string; name: string; category: string; gender: Gender; price: number | string; personalized: boolean;
  shape: Sheet["shape"]; name_pos?: NamePos | null; image: string | null; published: boolean; sort_order: number;
};

const toCover = (r: CoverRow): Cover => ({
  id: r.id, name: r.name, gender: r.gender, price: Number(r.price), theme: r.theme, namePos: r.name_pos,
  ...(r.image ? { image: r.image } : {}), published: r.published,
});
const toCustom = (r: CoverRow): CustomCover => ({
  id: r.id, name: r.name, desc: r.description ?? "", price: Number(r.price), theme: r.theme,
  ...(r.image ? { image: r.image } : {}),
  // Base pas encore mise à jour : l'ancienne couverture « sur-mesure » demandait déjà un thème.
  askTheme: r.ask_theme ?? r.id === "sur-mesure", published: r.published,
});
const toSheet = (r: SheetRow): Sheet => ({
  id: r.id, name: r.name, category: r.category, gender: r.gender, price: Number(r.price), personalized: r.personalized,
  namePos: r.name_pos ?? "none", shape: r.shape, ...(r.image ? { image: r.image } : {}), published: r.published,
});

async function readBooklet(sb: SupabaseClient, onlyPublished: boolean): Promise<BookletCatalog> {
  const cq = sb.from("booklet_covers").select("*").order("sort_order").order("name");
  const sq = sb.from("booklet_sheets").select("*").order("sort_order").order("name");
  const [c, s] = await Promise.all([onlyPublished ? cq.eq("published", true) : cq, onlyPublished ? sq.eq("published", true) : sq]);
  if (c.error) throw new Error(c.error.message);
  if (s.error) throw new Error(s.error.message);
  const covers = c.data as CoverRow[];
  return {
    covers: covers.filter((r) => !r.is_custom).map(toCover),
    customCovers: covers.filter((r) => r.is_custom).map(toCustom),
    sheets: (s.data as SheetRow[]).map(toSheet),
  };
}

/** Tout le configurateur, y compris ce qui est masqué, toujours à jour. Pour l'admin et le calcul du panier. */
export async function getBooklet(): Promise<BookletCatalog> {
  if (!supabaseConfigured) return SEED_BOOKLET;
  return readBooklet(adminClient(), false);
}

const publicBookletCached = unstable_cache(async () => readBooklet(publicClient(), true), ["public-booklet"], CACHE);

/** Ce que voient les clients dans l'atelier. Si Supabase est injoignable : les valeurs de départ plutôt qu'un atelier vide. */
export async function getPublicBooklet(): Promise<BookletCatalog> {
  if (!supabaseConfigured) return SEED_BOOKLET;
  try {
    return await publicBookletCached();
  } catch (e) {
    console.error("getPublicBooklet :", e);
    return SEED_BOOKLET;
  }
}

const TABLE = { cover: "booklet_covers", custom: "booklet_covers", sheet: "booklet_sheets" } as const;

/** Crée (originalId = null) ou modifie une couverture / une page. L'identifiant ne change jamais. */
export async function saveBookletEntry(kind: BookletKind, entry: Cover | CustomCover | Sheet, isNew: boolean): Promise<void> {
  const sb = adminClient();
  const e = entry as Cover & CustomCover & Sheet;
  const row =
    kind === "sheet"
      ? { name: e.name, category: e.category, gender: e.gender, price: e.price, personalized: !!e.personalized, shape: e.shape, name_pos: e.namePos, image: e.image ?? null, published: e.published }
      : kind === "cover"
        ? { name: e.name, gender: e.gender, price: e.price, theme: e.theme, name_pos: e.namePos, image: e.image ?? null, is_custom: false, description: null, published: e.published }
        : { name: e.name, gender: "mixte", price: e.price, theme: e.theme, name_pos: "none", image: e.image ?? null, is_custom: true, description: e.desc, ask_theme: e.askTheme, published: e.published };

  if (!isNew) {
    const { error } = await sb.from(TABLE[kind]).update(row).eq("id", e.id);
    if (error) throw new Error(error.message);
    return;
  }
  let q = sb.from(TABLE[kind]).select("sort_order").order("sort_order", { ascending: false }).limit(1);
  if (kind !== "sheet") q = q.eq("is_custom", kind === "custom");
  const { data: last } = await q.maybeSingle();
  const { error } = await sb.from(TABLE[kind]).insert({ id: e.id, ...row, sort_order: (last?.sort_order ?? -1) + 1 });
  if (error) throw new Error(error.message);
}

export async function deleteBookletEntry(kind: BookletKind, id: string): Promise<void> {
  const { error } = await adminClient().from(TABLE[kind]).delete().eq("id", id);
  if (error) throw new Error(error.message);
}

/** Enregistre l'ordre d'affichage : `ids` dans l'ordre voulu (la position devient le numéro d'ordre). */
export async function reorderBooklet(kind: BookletKind, ids: string[]): Promise<void> {
  const sb = adminClient();
  for (let i = 0; i < ids.length; i += 20) {
    const results = await Promise.all(ids.slice(i, i + 20).map((id, j) => sb.from(TABLE[kind]).update({ sort_order: i + j }).eq("id", id)));
    const failed = results.find((r) => r.error);
    if (failed?.error) throw new Error(failed.error.message);
  }
}

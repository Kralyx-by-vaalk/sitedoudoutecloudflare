// Validation / nettoyage d'un produit venant du navigateur. Pur (pas de fs), donc réutilisable avec Supabase.
import { AGE_BANDS, type AgeBand, type Collection, type Item } from "./catalog";
import { SHAPE_ORDER, TINT_HEX, type Shape, type Tint } from "./themes";

export const slugify = (s: string) =>
  s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 80);

const str = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");
const price = (v: unknown) => {
  const n = typeof v === "number" ? v : Number(String(v ?? "").replace(",", "."));
  return Number.isFinite(n) && n >= 0 && n <= 10000 ? Math.round(n * 100) / 100 : null;
};
const okImage = (u: string) => u.length <= 500 && (/^https:\/\//.test(u) || (u.startsWith("/") && !u.startsWith("//")));

export function sanitizeProduct(input: unknown): { product: Omit<Item, "custom"> } | { error: string } {
  if (!input || typeof input !== "object") return { error: "Données invalides." };
  const i = input as Record<string, unknown>;

  const name = str(i.name, 120);
  if (!name) return { error: "Le nom est obligatoire." };
  const slug = slugify(str(i.slug, 120) || name);
  if (!slug) return { error: "Adresse (slug) invalide." };

  const from = price(i.from);
  if (from === null) return { error: "Le prix est invalide." };
  let oldPrice: number | undefined;
  if (i.oldPrice !== undefined && i.oldPrice !== null && String(i.oldPrice).trim() !== "") {
    const o = price(i.oldPrice);
    if (o === null) return { error: "L'ancien prix est invalide." };
    oldPrice = o;
  }

  let weight: number | undefined;
  if (i.weight !== undefined && i.weight !== null && String(i.weight).trim() !== "") {
    const w = Number(String(i.weight).replace(",", ".").trim());
    if (!(Number.isFinite(w) && w >= 0 && w <= 100000)) return { error: "Le poids est invalide (en grammes, ex. 250)." };
    weight = Math.round(w);
  }

  const collection = (["livrets", "jeux", "accessoires"] as const).find((c) => c === i.collection) as Collection | undefined;
  if (!collection) return { error: "Choisissez une collection." };

  const ages = AGE_BANDS.filter((a) => Array.isArray(i.ages) && (i.ages as unknown[]).includes(a)) as AgeBand[];
  const topics = (Array.isArray(i.topics) ? (i.topics as unknown[]) : [])
    .map((t) => str(t, 30))
    .filter(Boolean)
    .filter((t, idx, all) => all.indexOf(t) === idx)
    .slice(0, 12);
  const images = (Array.isArray(i.images) ? (i.images as unknown[]) : []).map((u) => str(u, 500)).filter(okImage).slice(0, 8);

  const tint = (Object.keys(TINT_HEX) as Tint[]).find((t) => t === i.tint) ?? "sky";
  const shape = SHAPE_ORDER.find((s) => s === i.shape) ?? ("star" as Shape);

  return {
    product: {
      slug, name, blurb: str(i.blurb, 300), description: str(i.description, 5000) || undefined,
      from, oldPrice, weight, collection, group: str(i.group, 60) || undefined,
      ages, topics, images, tint, shape,
      published: i.published !== false, featured: i.featured === true, perso: i.perso === true, format: i.format === true,
    },
  };
}

// Validation / nettoyage des couvertures et des pages venant de l'admin. Pur : utilisable côté serveur et côté navigateur.
import { GENDERS, NAME_POS, type Cover, type CustomCover, type Gender, type NamePos, type Sheet } from "./booklet";
import { SHAPE_ORDER, THEMES, TINT_HEX, type Shape, type Tint } from "./themes";

export type BookletKind = "cover" | "custom" | "sheet";
export const KIND_LABEL: Record<BookletKind, string> = { cover: "couverture", custom: "couverture sur mesure", sheet: "page" };

const str = (v: unknown, max: number) => (typeof v === "string" ? v.trim().replace(/\s+/g, " ").slice(0, max) : "");
const money = (v: unknown) => {
  const n = typeof v === "number" ? v : Number(String(v ?? "").replace(",", ".").trim());
  return Number.isFinite(n) && n >= 0 && n <= 1000 ? Math.round(n * 100) / 100 : null;
};

/** Les images viennent de Supabase Storage (envoi depuis l'admin) ou du dossier public/ du site. Tout autre domaine ferait planter next/image. */
export function okBookletImage(u: string): boolean {
  if (u.length > 500) return false;
  if (u.startsWith("/") && !u.startsWith("//")) return true;
  const base = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!base) return false;
  try {
    const host = new URL(base).hostname;
    const url = new URL(u);
    return url.protocol === "https:" && url.hostname === host && url.pathname.startsWith("/storage/v1/object/public/");
  } catch {
    return false;
  }
}

const gender = (v: unknown): Gender => GENDERS.find((g) => g.key === v)?.key ?? "mixte";
const namePos = (v: unknown, fallback: NamePos): NamePos => NAME_POS.find((p) => p.key === v)?.key ?? fallback;
const theme = (v: unknown) => THEMES.find((t) => t.key === v)?.key ?? THEMES[0].key;
const shape = (v: unknown): Shape => SHAPE_ORDER.find((s) => s === v) ?? "star";
export const tintOf = (v: unknown): Tint | null => (Object.keys(TINT_HEX) as Tint[]).find((t) => t === v) ?? null;

type Out<T> = { value: T } | { error: string };

function common(i: Record<string, unknown>, label: string): Out<{ name: string; price: number; image?: string; published: boolean }> {
  const name = str(i.name, 60);
  if (!name) return { error: "Le nom est obligatoire." };
  const price = money(i.price);
  if (price === null) return { error: "Le prix est invalide (ex. 2 ou 2,50)." };
  const raw = str(i.image, 500);
  if (raw && !okBookletImage(raw)) return { error: `L'image de la ${label} n'est pas valable : envoyez-la depuis l'admin.` };
  return { value: { name, price, image: raw || undefined, published: i.published !== false } };
}

export function sanitizeCover(input: unknown): Out<Omit<Cover, "id">> {
  const i = (input ?? {}) as Record<string, unknown>;
  const c = common(i, "couverture");
  if ("error" in c) return c;
  return { value: { ...c.value, gender: gender(i.gender), theme: theme(i.theme), namePos: namePos(i.namePos, "bottom") } };
}

export function sanitizeCustomCover(input: unknown): Out<Omit<CustomCover, "id">> {
  const i = (input ?? {}) as Record<string, unknown>;
  const c = common(i, "couverture");
  if ("error" in c) return c;
  return { value: { ...c.value, desc: str(i.desc, 200), theme: theme(i.theme), askTheme: i.askTheme === true } };
}

export function sanitizeSheet(input: unknown): Out<Omit<Sheet, "id">> {
  const i = (input ?? {}) as Record<string, unknown>;
  const c = common(i, "page");
  if ("error" in c) return c;
  // Le récapitulatif de commande liste les pages séparées par « , » : une virgule dans un nom casserait le calcul du prix.
  if (c.value.name.includes(",")) return { error: "Le nom d'une page ne peut pas contenir de virgule." };
  const category = str(i.category, 30);
  if (!category) return { error: "Choisissez ou écrivez une catégorie." };
  if (category.includes(",")) return { error: "Le nom d'une catégorie ne peut pas contenir de virgule." };
  const personalized = i.personalized === true;
  return {
    value: {
      ...c.value, category, gender: gender(i.gender), personalized, shape: shape(i.shape),
      namePos: personalized ? namePos(i.namePos, "none") : "none",
    },
  };
}

/** Identifiant d'une nouvelle entrée : le nom sans accents, rendu unique. */
export function newId(name: string, taken: string[]): string {
  const base = name.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40) || "page";
  if (!taken.includes(base)) return base;
  for (let n = 2; n < 1000; n++) if (!taken.includes(`${base}-${n}`)) return `${base}-${n}`;
  return `${base}-${Date.now()}`;
}

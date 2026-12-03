import type { Shape, Tint } from "./themes";

export type Product = {
  slug: string;
  name: string;
  blurb: string;
  from: number; // prix indicatif à ajuster
  tint: Tint;
  shape: Shape;
  group?: string;
  image?: string; // ancien champ : une seule image (remplacé par `images`)
  custom?: boolean;
  // --- champs gérés depuis /admin ---
  description?: string; // description complète (page produit)
  oldPrice?: number; // ancien prix barré
  images?: string[]; // la première = image principale
  ages?: AgeBand[];
  topics?: string[];
  weight?: number; // poids en grammes (sert au calcul de la livraison)
  published?: boolean; // false = masqué du site
  featured?: boolean; // affiché dans « Les chouchous »
  perso?: boolean; // propose le prénom sur la couverture
  format?: boolean; // propose l'option « prêt à l'emploi »
};

const LIVRETS: Product[] = [
  { slug: "livret-sur-mesure", name: "Mon livret sur mesure", blurb: "Choisissez la couverture, composez les pages une par une.", from: 5, tint: "rose", shape: "heart", custom: true },
  { slug: "premier-livret", name: "Le premier livret", blurb: "Treize pages plastifiées à scratcher, pour éveiller en douceur.", from: 26, tint: "sky", shape: "cloud" },
  { slug: "livret-emotions", name: "Le livret des émotions", blurb: "Reconnaître, nommer et apprivoiser ce qu'on ressent.", from: 14, tint: "lavender", shape: "heart" },
  { slug: "imagier-animaux", name: "L'imagier des animaux", blurb: "Trente pages d'animaux, au format poche A5.", from: 14, tint: "butter", shape: "flower" },
  { slug: "livret-bilingue", name: "Le livret bilingue", blurb: "Apprendre les mots d'une autre langue en jouant.", from: 26, tint: "mint", shape: "leaf" },
  { slug: "box-noel", name: "La box magique de Noël", blurb: "Quatre tomes et des petits cadeaux pour patienter jusqu'au 25.", from: 63, tint: "peach", shape: "star" },
];

const JEUX: Product[] = [
  { slug: "loto-couleurs", name: "Le loto des couleurs", blurb: "Associer, nommer, gagner.", from: 20, tint: "rose", shape: "drop", group: "Les lotos" },
  { slug: "loto-animaux", name: "Le loto des animaux", blurb: "Une ferme entière à retrouver.", from: 18, tint: "butter", shape: "flower", group: "Les lotos" },
  { slug: "loto-aliments", name: "Le loto des aliments", blurb: "Fruits et légumes à reconnaître.", from: 16, tint: "mint", shape: "leaf", group: "Les lotos" },
  { slug: "aimants-couleurs", name: "Les aimants des couleurs", blurb: "Onze aimants à trier sur le frigo.", from: 8, tint: "sky", shape: "drop", group: "Les aimants" },
  { slug: "aimants-chiffres", name: "Les chiffres aimantés", blurb: "Découvrir les nombres de 1 à 10.", from: 8, tint: "lavender", shape: "star", group: "Les aimants" },
  { slug: "aimants-lettres", name: "Les lettres aimantées", blurb: "L'alphabet à portée de main.", from: 17, tint: "peach", shape: "cloud", group: "Les aimants" },
  { slug: "aimants-xxl", name: "Les 20 aimants XXL", blurb: "Grands, faciles à attraper, difficiles à perdre.", from: 12, tint: "rose", shape: "heart", group: "Les aimants" },
  { slug: "memo-chiffres", name: "Le mémo des chiffres", blurb: "Retrouver les paires de 1 à 10.", from: 14, tint: "sky", shape: "star", group: "Les jeux de cartes" },
  { slug: "memo-alphabet", name: "Le mémo de l'alphabet", blurb: "Les lettres s'apprennent en retournant des cartes.", from: 19, tint: "butter", shape: "cloud", group: "Les jeux de cartes" },
  { slug: "sept-familles-animaux", name: "Les 7 familles des animaux", blurb: "Le grand classique, côté ferme et forêt.", from: 12, tint: "mint", shape: "flower", group: "Les jeux de cartes" },
  { slug: "sept-familles-perso", name: "Les 7 familles personnalisées", blurb: "Les vraies familles, en cartes.", from: 18, tint: "lavender", shape: "heart", group: "Les jeux de cartes" },
  { slug: "barbecue", name: "Le barbecue éducatif", blurb: "Faire griller, compter, deviner.", from: 14, tint: "peach", shape: "bolt", group: "Jouer à la dînette" },
  { slug: "brochettes-fruits", name: "Les brochettes de fruits", blurb: "Composer des brochettes colorées.", from: 8, tint: "rose", shape: "drop", group: "Jouer à la dînette" },
  { slug: "cartes-yoga", name: "Les 23 cartes de yoga", blurb: "Respirer et s'étirer comme un animal.", from: 12, tint: "mint", shape: "leaf", group: "Calme et routines" },
  { slug: "affiche-routine", name: "L'affiche « Ma routine »", blurb: "Matin, midi, soir : on sait ce qui vient ensuite.", from: 8, tint: "butter", shape: "moon", group: "Calme et routines" },
  { slug: "affiche-meteo", name: "L'affiche météo", blurb: "Quel temps fait-il aujourd'hui ?", from: 5, tint: "sky", shape: "cloud", group: "Calme et routines" },
  { slug: "affiche-propre", name: "L'affiche « Je deviens propre »", blurb: "Un petit tableau d'encouragements.", from: 5, tint: "lavender", shape: "star", group: "Calme et routines" },
];

const ACCESSOIRES: Product[] = [
  { slug: "feutre-noir", name: "Le feutre effaçable noir", blurb: "Pour écrire, tracer, recommencer.", from: 1, tint: "lavender", shape: "bolt" },
  { slug: "feutres-8", name: "Les feutres effaçables, 8 couleurs", blurb: "Une boîte d'arc-en-ciel.", from: 3, tint: "rose", shape: "drop" },
  { slug: "pochette-livret", name: "La pochette pour livret", blurb: "Pour que le livret voyage sans se plier.", from: 3, tint: "sky", shape: "cloud" },
  { slug: "pochette-scratch", name: "La pochette de rangement des pièces", blurb: "Toutes les petites pièces au même endroit.", from: 2, tint: "mint", shape: "leaf" },
];

// ---------- Âges ----------
export const AGE_BANDS = ["1-2", "3-4", "5-6", "7+"] as const;
export type AgeBand = (typeof AGE_BANDS)[number];
export const AGE_LABEL: Record<AgeBand, string> = { "1-2": "1 à 2 ans", "3-4": "3 à 4 ans", "5-6": "5 à 6 ans", "7+": "7 ans et plus" };

// ---------- Boutique ----------
export type Collection = "livrets" | "jeux" | "accessoires";
export type Item = Product & { collection: Collection };
export const COLLECTION_LABEL: Record<Collection, string> = { livrets: "Livrets", jeux: "Jeux & affiches", accessoires: "Accessoires" };

// Âges conseillés et thèmes des produits d'origine (valeurs de départ).
const ALL_AGES: AgeBand[] = [...AGE_BANDS];
const META: Record<string, { ages: AgeBand[]; topics: string[] }> = {
  "livret-sur-mesure": { ages: ALL_AGES, topics: ["Animaux", "Couleurs", "Chiffres", "Lettres", "Émotions", "Routines"] },
  "premier-livret": { ages: ["1-2", "3-4"], topics: ["Couleurs", "Chiffres", "Lettres"] },
  "livret-emotions": { ages: ["3-4", "5-6", "7+"], topics: ["Émotions"] },
  "imagier-animaux": { ages: ["1-2", "3-4"], topics: ["Animaux"] },
  "livret-bilingue": { ages: ["5-6", "7+"], topics: ["Langues"] },
  "box-noel": { ages: ["3-4", "5-6"], topics: ["Noël"] },
  "loto-couleurs": { ages: ["3-4", "5-6"], topics: ["Couleurs"] },
  "loto-animaux": { ages: ["3-4", "5-6"], topics: ["Animaux"] },
  "loto-aliments": { ages: ["3-4", "5-6"], topics: ["Alimentation"] },
  "aimants-couleurs": { ages: ["1-2", "3-4"], topics: ["Couleurs"] },
  "aimants-chiffres": { ages: ["3-4", "5-6"], topics: ["Chiffres"] },
  "aimants-lettres": { ages: ["3-4", "5-6", "7+"], topics: ["Lettres"] },
  "aimants-xxl": { ages: ["1-2", "3-4"], topics: ["Couleurs"] },
  "memo-chiffres": { ages: ["3-4", "5-6"], topics: ["Chiffres"] },
  "memo-alphabet": { ages: ["3-4", "5-6", "7+"], topics: ["Lettres"] },
  "sept-familles-animaux": { ages: ["3-4", "5-6", "7+"], topics: ["Animaux"] },
  "sept-familles-perso": { ages: ["3-4", "5-6", "7+"], topics: ["Famille"] },
  barbecue: { ages: ["3-4", "5-6"], topics: ["Alimentation"] },
  "brochettes-fruits": { ages: ["1-2", "3-4"], topics: ["Alimentation"] },
  "cartes-yoga": { ages: ["3-4", "5-6", "7+"], topics: ["Calme"] },
  "affiche-routine": { ages: ["3-4", "5-6"], topics: ["Routines"] },
  "affiche-meteo": { ages: ["3-4", "5-6"], topics: ["Météo"] },
  "affiche-propre": { ages: ["1-2", "3-4"], topics: ["Routines"] },
};

const FEATURED_SLUGS = new Set(["livret-sur-mesure", "premier-livret", "loto-couleurs", "cartes-yoga", "livret-emotions"]);
const PERSO = new Set(["sept-familles-perso"]);

/** Catalogue de départ. Une fois enregistré depuis /admin, c'est la base (fichier, puis Supabase) qui fait foi. */
export const SEED_ITEMS: Item[] = [
  ...LIVRETS.map((p) => ({ ...p, collection: "livrets" as const })),
  ...JEUX.map((p) => ({ ...p, collection: "jeux" as const })),
  ...ACCESSOIRES.map((p) => ({ ...p, collection: "accessoires" as const })),
].map(
  (p): Item => ({
    ...p,
    ages: META[p.slug]?.ages ?? ALL_AGES,
    topics: META[p.slug]?.topics ?? [],
    featured: FEATURED_SLUGS.has(p.slug),
    perso: !p.custom && (p.collection === "livrets" || PERSO.has(p.slug)),
    format: !p.custom && p.collection === "livrets" && p.slug !== "box-noel",
    published: true,
  }),
);

export const isPerso = (p: Item) => !p.custom && !!p.perso;
export const hasFormat = (p: Item) => !p.custom && !!p.format;
export const mainImage = (p: Pick<Product, "images" | "image">) => p.images?.[0] ?? p.image;

const COLLECTION_TEXT: Record<string, { title: string; intro: string; match?: Collection }> = {
  tout: { title: "Toute la boutique", intro: "Livrets, jeux, affiches et accessoires. Tout est fait pour jouer et apprendre." },
  livrets: { title: "Les livrets d'activités", intro: "Prêts à partir ou sur mesure, adaptés à l'âge et au rythme de chaque enfant.", match: "livrets" },
  jeux: { title: "Jeux & affiches", intro: "Lotos, aimants, mémos, cartes de yoga et routines.", match: "jeux" },
  accessoires: { title: "Les accessoires", intro: "Pour écrire, effacer, ranger et emporter.", match: "accessoires" },
};

export type CollectionData = { title: string; intro: string; items: Item[] };
export function buildCollections(items: Item[]): Record<string, CollectionData> {
  return Object.fromEntries(
    Object.entries(COLLECTION_TEXT).map(([k, v]) => [k, { title: v.title, intro: v.intro, items: v.match ? items.filter((i) => i.collection === v.match) : items }]),
  );
}
export const bestsellers = (items: Item[]) => items.filter((p) => p.featured);

export const euro = (n: number) => (Number.isInteger(n) ? `${n.toLocaleString("fr-FR")} €` : `${n.toFixed(2).replace(".", ",")} €`);

// ---------- Filtres : âge et thème ----------
export const agesOf = (p: Item): AgeBand[] => (p.ages && p.ages.length > 0 ? p.ages : ALL_AGES);
export const topicsOf = (p: Item): string[] => p.topics ?? [];

/** « 3 à 6 ans » ; null pour les produits de tous âges. */
export function ageLabel(p: Item): string | null {
  const ages = agesOf(p);
  if (ages.length === AGE_BANDS.length) return null;
  const first = ages[0];
  const last = ages[ages.length - 1];
  const lo = first === "7+" ? "7" : first.split("-")[0];
  if (last === "7+") return `Dès ${lo} ans`;
  return `${lo} à ${last.split("-")[1]} ans`;
}

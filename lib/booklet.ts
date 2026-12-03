// Catalogue du constructeur de livret : couvertures, couvertures sur mesure et pages (fiches d'activités).
// Tout se gère depuis /admin > Livrets (base de données Supabase).
// Les listes SEED_* ci-dessous ne servent que de valeurs de départ quand Supabase n'est pas branché (dev local)
// ou injoignable : le site s'affiche alors quand même.
import type { Shape, Tint } from "./themes";

export type Gender = "fille" | "garcon" | "mixte";
export const GENDERS: { key: Gender; label: string }[] = [
  { key: "fille", label: "Fille" },
  { key: "garcon", label: "Garçon" },
  { key: "mixte", label: "Les deux" },
];

/** Où le prénom s'écrit sur l'image. */
export type NamePos = "top" | "bottom" | "center" | "none";
export const NAME_POS: { key: NamePos; label: string }[] = [
  { key: "bottom", label: "En bas" },
  { key: "center", label: "Au milieu" },
  { key: "top", label: "En haut" },
  { key: "none", label: "Pas de prénom" },
];

export type Cover = {
  id: string;
  name: string;
  gender: Gender;
  price: number;
  theme: string; // thème de remplacement (clé de lib/themes.ts) quand il n'y a pas d'image
  namePos: NamePos;
  image?: string;
  published: boolean;
};

/** Couverture « sur mesure » : le client décrit ce qu'il veut (thème, photo…). Peut demander un texte au client. */
export type CustomCover = {
  id: string;
  name: string;
  desc: string;
  price: number;
  theme: string;
  image?: string;
  askTheme: boolean; // true = le client doit écrire un thème (« Dinosaures, football… »)
  published: boolean;
};

export type Sheet = {
  id: string;
  name: string;
  category: string; // libre : de nouvelles catégories se créent simplement en les écrivant dans l'admin
  gender: Gender;
  price: number;
  personalized?: boolean; // la page affiche le prénom de l'enfant
  namePos: NamePos; // pour une page avec image : où le prénom s'écrit (« none » = pas de prénom)
  shape: Shape; // dessin de remplacement quand il n'y a pas d'image
  image?: string;
  published: boolean;
};

export type BookletCatalog = { covers: Cover[]; customCovers: CustomCover[]; sheets: Sheet[] };

/** Ordre habituel des catégories ; celles créées dans l'admin viennent ensuite, par ordre alphabétique. */
export const DEFAULT_CATEGORIES = ["Chiffres", "Lettres", "Formes", "Couleurs", "Émotions", "Routines", "Animaux", "Météo", "Langues"];

export function categoriesOf(sheets: { category: string }[]): string[] {
  const present = [...new Set(sheets.map((s) => s.category).filter(Boolean))];
  const known = DEFAULT_CATEGORIES.filter((c) => present.includes(c));
  const others = present.filter((c) => !DEFAULT_CATEGORIES.includes(c)).sort((a, b) => a.localeCompare(b, "fr"));
  return [...known, ...others];
}

export const matchGender = (item: Gender, want: Gender) => want === "mixte" || item === want || item === "mixte";

// ---------- Valeurs de départ ----------
const cover = (id: string, name: string, gender: Gender, theme: string): Cover => ({ id, name, gender, price: 2, theme, namePos: "bottom", published: true });

const SEED_COVERS: Cover[] = [
  cover("licorne", "Licorne magique", "fille", "licornes"),
  cover("princesse", "Princesse des nuages", "fille", "princesses"),
  cover("sirene", "Petite sirène", "fille", "sirenes"),
  cover("danse", "Danseuse étoile", "fille", "danse"),
  cover("robot", "Robot rigolo", "garcon", "robots"),
  cover("pompier", "Petit pompier", "garcon", "pompiers"),
  cover("espace", "Voyage dans l'espace", "garcon", "planetes"),
  cover("lionceau", "Lionceau", "mixte", "animaux"),
  cover("foret", "Forêt enchantée", "mixte", "nature"),
];

const SEED_CUSTOM_COVERS: CustomCover[] = [
  { id: "sur-mesure", name: "Couverture à thème", desc: "Dessinée pour l'occasion : dites-nous le thème.", price: 3, theme: "planetes", askTheme: true, published: true },
  { id: "photo", name: "À partir d'une photo", desc: "Votre enfant en personnage illustré. La photo est demandée après la commande.", price: 3, theme: "danse", askTheme: false, published: true },
];

const sheet = (id: string, name: string, category: string, gender: Gender, price: number, shape: Shape, personalized = false): Sheet => ({
  id, name, category, gender, price, shape, personalized, namePos: "none", published: true,
});

const SEED_SHEETS: Sheet[] = [
  sheet("prenom", "Mon prénom", "Lettres", "mixte", 3, "star", true),
  sheet("nombres", "Les nombres", "Chiffres", "mixte", 2, "star"),
  sheet("nombres-ballons", "Les nombres en ballons", "Chiffres", "fille", 2, "heart"),
  sheet("alphabet", "L'alphabet", "Lettres", "mixte", 2, "cloud"),
  sheet("formes", "Complète les formes", "Formes", "mixte", 2, "star"),
  sheet("couleurs", "Les couleurs", "Couleurs", "mixte", 2, "drop"),
  sheet("velos", "Les couleurs en vélo", "Couleurs", "garcon", 2, "bolt"),
  sheet("emotions", "Mes émotions", "Émotions", "mixte", 2, "heart"),
  sheet("meteo", "La météo du jour", "Météo", "mixte", 2, "cloud"),
  sheet("routine", "Ma routine du jour", "Routines", "mixte", 2, "moon"),
  sheet("ferme", "Les animaux de la ferme", "Animaux", "mixte", 2, "flower"),
  sheet("savane", "Les animaux de la savane", "Animaux", "garcon", 2, "leaf"),
  sheet("jours", "Les jours de la semaine", "Routines", "mixte", 2, "moon"),
  sheet("hello", "Dire bonjour dans le monde", "Langues", "mixte", 2, "cloud"),
];

export const SEED_BOOKLET: BookletCatalog = { covers: SEED_COVERS, customCovers: SEED_CUSTOM_COVERS, sheets: SEED_SHEETS };

export const DEFAULT_BACK_TEXT = "Préparé à la main, avec amour.";
export const DEFAULT_BACK_TINT: Tint = "sky";

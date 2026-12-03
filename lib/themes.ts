export type Shape = "star" | "moon" | "cloud" | "heart" | "flower" | "drop" | "bolt" | "leaf";
export type Tint = "rose" | "mint" | "sky" | "butter" | "lavender" | "peach";

export const TINT_HEX: Record<Tint, string> = {
  rose: "#F9CFE0",
  mint: "#C9F0C4",
  sky: "#D0DEFF",
  butter: "#FFEDB3",
  lavender: "#E0D8FA",
  peach: "#FFD5B8",
};

export type Theme = { key: string; label: string; tint: Tint; shape: Shape };

export const THEMES: Theme[] = [
  { key: "licornes", label: "Licornes", tint: "lavender", shape: "star" },
  { key: "animaux", label: "Animaux", tint: "butter", shape: "flower" },
  { key: "robots", label: "Robots", tint: "sky", shape: "bolt" },
  { key: "sirenes", label: "Sirènes", tint: "mint", shape: "drop" },
  { key: "planetes", label: "Planètes", tint: "lavender", shape: "moon" },
  { key: "princesses", label: "Princesses", tint: "rose", shape: "heart" },
  { key: "pompiers", label: "Pompiers", tint: "peach", shape: "bolt" },
  { key: "nature", label: "Nature", tint: "mint", shape: "leaf" },
  { key: "danse", label: "Danse", tint: "rose", shape: "cloud" },
  { key: "chiffres", label: "Chiffres", tint: "sky", shape: "star" },
  { key: "lettres", label: "Lettres", tint: "butter", shape: "cloud" },
];

export const themeByKey = (key: string | undefined) =>
  THEMES.find((t) => t.key === key) ?? THEMES[0];

export const SHAPE_ORDER: Shape[] = ["star", "moon", "cloud", "heart", "flower", "drop", "bolt", "leaf"];

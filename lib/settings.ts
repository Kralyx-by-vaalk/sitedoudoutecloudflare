// Réglages modifiables depuis /admin (onglet « Réglages ») : suppléments et dernière page du livret.
// Les prix des couvertures et des pages se règlent dans /admin > Livrets (ils sont stockés avec chaque couverture / page).
// Les valeurs de lib/site.ts servent de valeurs de départ.
import { DEFAULT_BACK_TEXT, DEFAULT_BACK_TINT } from "./booklet";
import { tintOf } from "./booklet-validate";
import { SITE } from "./site";
import type { Tint } from "./themes";

export type ShopSettings = {
  readyToUseExtra: number; // supplément « prêt à l'emploi »
  giftWrapPrice: number; // emballage cadeau
  backText: string; // texte de la dernière page du livret (vide = rien)
  backTint: Tint; // couleur de fond de la dernière page
};

export const DEFAULT_SETTINGS: ShopSettings = {
  readyToUseExtra: SITE.readyToUseExtra,
  giftWrapPrice: SITE.giftWrapPrice,
  backText: DEFAULT_BACK_TEXT,
  backTint: DEFAULT_BACK_TINT,
};

const money = (v: unknown) => {
  const n = typeof v === "number" ? v : Number(String(v ?? "").replace(",", ".").trim());
  return Number.isFinite(n) && n >= 0 && n <= 1000 ? Math.round(n * 100) / 100 : null;
};

export function sanitizeSettings(input: unknown): { settings: ShopSettings } | { error: string } {
  const i = (input ?? {}) as Record<string, unknown>;
  const ready = money(i.readyToUseExtra);
  if (ready === null) return { error: "Le supplément « prêt à l'emploi » est invalide." };
  const gift = money(i.giftWrapPrice);
  if (gift === null) return { error: "Le prix de l'emballage cadeau est invalide." };
  const backText = typeof i.backText === "string" ? i.backText.trim().slice(0, 80) : DEFAULT_SETTINGS.backText;
  const backTint = tintOf(i.backTint) ?? DEFAULT_SETTINGS.backTint;
  return { settings: { readyToUseExtra: ready, giftWrapPrice: gift, backText, backTint } };
}

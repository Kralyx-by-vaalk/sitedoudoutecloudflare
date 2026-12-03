// Tarifs de livraison : transporteurs + tranches de poids. Pur (pas de fs), partagé client / serveur.
export type Tier = { id: string; maxKg: number; price: number }; // « jusqu'à maxKg : price € »
export type Carrier = {
  id: string;
  name: string;
  delay: string; // ex. « 3 à 5 jours ouvrés »
  enabled: boolean;
  freeFrom: number | null; // livraison offerte dès ce montant de panier (null = jamais)
  tiers: Tier[];
};
export type ShippingConfig = { carriers: Carrier[]; packagingG: number }; // packagingG : poids de l'emballage (g), ajouté une fois au colis, pour tous les transporteurs
export type ShippingOption = { id: string; name: string; delay: string; price: number };

export const DEFAULT_SHIPPING: ShippingConfig = {
  packagingG: 0,
  carriers: [
    { id: "mondial-relay", name: "Mondial Relay", delay: "3 à 5 jours ouvrés", enabled: true, freeFrom: 70, tiers: [{ id: "t1", maxKg: 30, price: 5 }] },
  ],
};

/** Prix d'un transporteur pour un poids (kg) et un montant de panier. null = indisponible ou poids hors tranches. */
export function shippingPrice(c: Carrier, kg: number, cartTotal = 0): number | null {
  if (!c.enabled) return null;
  const g = Math.round(kg * 1000); // comparaison en grammes : pas d'erreur d'arrondi
  const tier = [...c.tiers].sort((a, b) => a.maxKg - b.maxKg).find((t) => g <= Math.round(t.maxKg * 1000));
  if (!tier) return null; // hors tranches : même « offerte », le transporteur ne peut pas prendre ce colis
  if (c.freeFrom !== null && cartTotal >= c.freeFrom) return 0;
  return tier.price;
}

/**
 * Seuil « livraison offerte dès X € » affiché sur le site = le plus bas seuil des transporteurs actifs.
 * null = aucun transporteur n'offre la livraison (on n'affiche rien). Sans transporteur actif, c'est l'ancien forfait (`fallback`).
 */
export function freeShippingThreshold(config: ShippingConfig, fallback: number): number | null {
  const active = config.carriers.filter((c) => c.enabled);
  if (active.length === 0) return fallback;
  const seuils = active.map((c) => c.freeFrom).filter((v): v is number => v !== null);
  return seuils.length ? Math.min(...seuils) : null;
}

/** Poids total du colis en kg : articles (poids × quantité) + emballage (une fois). */
export const cartWeightKg = (lines: { weightG: number; qty: number }[], packagingG: number) =>
  (lines.reduce((n, l) => n + l.weightG * l.qty, 0) + packagingG) / 1000;

/** Transporteurs disponibles pour ce colis, du moins cher au plus cher. */
export function shippingOptions(config: ShippingConfig, kg: number, cartTotal: number): ShippingOption[] {
  return config.carriers
    .map((c) => ({ c, price: shippingPrice(c, kg, cartTotal) }))
    .filter((x): x is { c: Carrier; price: number } => x.price !== null)
    .map(({ c, price }) => ({ id: c.id, name: c.name, delay: c.delay, price }))
    .sort((a, b) => a.price - b.price);
}

const num = (v: unknown) => {
  const n = typeof v === "number" ? v : Number(String(v ?? "").replace(",", ".").trim());
  return Number.isFinite(n) ? n : NaN;
};
const txt = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");
const uid = () => Math.random().toString(36).slice(2, 10);

export function sanitizeShipping(input: unknown): { config: ShippingConfig } | { error: string } {
  const raw = (input as { carriers?: unknown })?.carriers;
  if (!Array.isArray(raw)) return { error: "Données invalides." };
  if (raw.length > 20) return { error: "20 transporteurs maximum." };

  const carriers: Carrier[] = [];
  for (const c of raw as Record<string, unknown>[]) {
    const name = txt(c?.name, 60);
    if (!name) return { error: "Chaque transporteur doit avoir un nom." };

    let freeFrom: number | null = null;
    if (c.freeFrom !== null && c.freeFrom !== undefined && String(c.freeFrom).trim() !== "") {
      freeFrom = num(c.freeFrom);
      if (!(freeFrom >= 0 && freeFrom <= 100000)) return { error: `${name} : seuil de livraison offerte invalide.` };
      freeFrom = Math.round(freeFrom * 100) / 100;
    }

    const tiersRaw = Array.isArray(c.tiers) ? (c.tiers as Record<string, unknown>[]) : [];
    if (tiersRaw.length > 50) return { error: `${name} : 50 tranches maximum.` };
    const tiers: Tier[] = [];
    for (const t of tiersRaw) {
      const maxKg = num(t?.maxKg);
      const price = num(t?.price);
      if (!(maxKg > 0 && maxKg <= 1000)) return { error: `${name} : un poids de tranche est invalide (nombre positif attendu).` };
      if (!(price >= 0 && price <= 1000)) return { error: `${name} : un prix de tranche est invalide.` };
      tiers.push({ id: txt(t.id, 20) || uid(), maxKg: Math.round(maxKg * 1000) / 1000, price: Math.round(price * 100) / 100 });
    }
    tiers.sort((a, b) => a.maxKg - b.maxKg);
    for (let i = 1; i < tiers.length; i++) if (tiers[i].maxKg === tiers[i - 1].maxKg) return { error: `${name} : deux tranches ont le même poids maximum (${tiers[i].maxKg} kg).` };

    carriers.push({ id: txt(c.id, 40) || uid(), name, delay: txt(c.delay, 80), enabled: c.enabled !== false, freeFrom, tiers });
  }
  const pk = (input as { packagingG?: unknown }).packagingG;
  const packagingG = pk === undefined || pk === null || String(pk).trim() === "" ? 0 : num(pk);
  if (!(packagingG >= 0 && packagingG <= 50000)) return { error: "Le poids de l'emballage est invalide (en grammes)." };
  return { config: { carriers, packagingG: Math.round(packagingG) } };
}

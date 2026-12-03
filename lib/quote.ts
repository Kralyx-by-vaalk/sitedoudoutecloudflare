// Devis panier côté serveur : prix des lignes, poids total (articles + emballage), transporteurs possibles.
// Le navigateur n'envoie jamais de prix ni de poids : tout est relu depuis le catalogue.
import { shippingFor } from "./order";
import { priceLine, type ClientLine, type PricedLine } from "./pricing";
import { cartWeightKg, shippingOptions, type ShippingOption } from "./shipping";
import { getBooklet, getItems, getSettings, getShipping } from "./store";

export type Quote = { lines: PricedLine[]; subtotal: number; weightKg: number; options: ShippingOption[] };

export async function quoteCart(raw: ClientLine[]): Promise<Quote | null> {
  if (!Array.isArray(raw) || raw.length === 0 || raw.length > 30) return null;
  const [items, config, settings, booklet] = await Promise.all([getItems(), getShipping(), getSettings(), getBooklet()]);
  const priced = raw.map((l) => priceLine(l, items, settings, booklet));
  if (priced.some((l) => !l)) return null;
  const lines = priced as PricedLine[];
  const subtotal = lines.reduce((n, l) => n + l.unit * l.qty, 0);
  const weightKg = cartWeightKg(lines, config.packagingG ?? 0);

  // Aucun transporteur actif dans l'admin : on retombe sur l'ancien forfait pour ne pas bloquer les commandes.
  const options = config.carriers.some((c) => c.enabled)
    ? shippingOptions(config, weightKg, subtotal)
    : [{ id: "standard", name: "Livraison standard", delay: "", price: shippingFor(subtotal) }];
  return { lines, subtotal, weightKg, options };
}

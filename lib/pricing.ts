// Recalcul des prix côté serveur : le navigateur n'envoie QUE ce que le client a choisi (produit, quantité, options),
// jamais un montant. Tout ce qui est débité est recalculé ici à partir du catalogue.
import type { BookletCatalog } from "./booklet";
import { hasFormat, type Item } from "./catalog";
import type { ShopSettings } from "./settings";

export type ClientLine = { slug: string; qty: number; details: string[] };
export type PricedLine = { name: string; unit: number; qty: number; details: string[]; weightG: number };

export function priceLine(l: ClientLine, items: Item[], s: ShopSettings, booklet: BookletCatalog): PricedLine | null {
  const qty = Math.floor(Number(l.qty));
  if (!Number.isFinite(qty) || qty < 1 || qty > 20) return null;
  const details = (Array.isArray(l.details) ? l.details : [])
    .filter((d): d is string => typeof d === "string")
    .slice(0, 12)
    .map((d) => d.slice(0, d.startsWith("Pages (") ? 4000 : 400)); // la liste des pages peut être longue

  // Livret créé dans l'atelier : prix = couverture + fiches + options, relu depuis les détails du panier.
  if (l.slug === "livret-sur-mesure") {
    // Seuls les éléments visibles sur le site comptent : un élément masqué depuis l'ajout au panier rend le panier invalide.
    const covers = booklet.covers.filter((c) => c.published);
    const customs = booklet.customCovers.filter((c) => c.published);
    const sheetList = booklet.sheets.filter((x) => x.published);
    const coverRaw = details.find((d) => d.startsWith("Couverture : "))?.slice("Couverture : ".length);
    const cover =
      [...covers, ...customs].find((c) => c.name === coverRaw) ??
      customs.find((c) => c.askTheme && coverRaw?.startsWith(`${c.name} (`)); // « Nom (thème écrit par le client) »
    if (!cover) return null;
    const pagesLine = details.find((d) => d.startsWith("Pages ("));
    const names = pagesLine ? pagesLine.split(" : ").slice(1).join(" : ").split(", ").filter(Boolean) : [];
    let sheets = 0;
    for (const n of names) {
      const sheet = sheetList.find((x) => x.name === n);
      if (!sheet) return null;
      sheets += sheet.price;
    }
    const pret = details.includes("Option : prêt à l'emploi");
    const gift = details.includes("Emballage cadeau");
    const unit = cover.price + sheets + (pret ? s.readyToUseExtra : 0) + (gift ? s.giftWrapPrice : 0);
    return { name: "Livret personnalisé", unit, qty, details, weightG: items.find((x) => x.slug === l.slug)?.weight ?? 0 };
  }

  const p = items.find((x) => x.slug === l.slug);
  if (!p || p.published === false) return null;
  const pret = hasFormat(p) && details.includes("Prêt à l'emploi");
  return { name: p.name, unit: p.from + (pret ? s.readyToUseExtra : 0), qty, details, weightG: p.weight ?? 0 };
}

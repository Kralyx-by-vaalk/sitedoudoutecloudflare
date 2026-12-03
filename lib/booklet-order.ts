// Relit les « détails » d'un livret personnalisé tels que le configurateur les écrit dans le panier (components/BookletBuilder.tsx).
// Pur (client + serveur). Si le configurateur change ses libellés, c'est ici qu'il faut ajuster.
export type BookletOrder = {
  name: string | null; // null = « sans prénom »
  gender: string;
  ready: boolean; // option « prêt à l'emploi »
  coverRaw: string; // « Petit pompier » ou « Sur mesure (Dinosaures) »
  pages: string[]; // dans l'ordre choisi par le client
  gift: boolean;
  notes: string;
  extra: string[]; // lignes non reconnues, affichées telles quelles
};

const after = (d: string, prefix: string) => (d.startsWith(prefix) ? d.slice(prefix.length).trim() : null);

/** null = ce n'est pas un livret créé dans l'atelier. */
export function parseBooklet(details: string[]): BookletOrder | null {
  if (!details.some((d) => d.startsWith("Couverture : ")) || !details.some((d) => d.startsWith("Pages ("))) return null;
  const b: BookletOrder = { name: "", gender: "", ready: false, coverRaw: "", pages: [], gift: false, notes: "", extra: [] };
  for (const d of details) {
    let v: string | null;
    if ((v = after(d, "Prénom : ")) !== null) b.name = v.toLowerCase() === "sans prénom" ? null : v;
    else if ((v = after(d, "Genre : ")) !== null) b.gender = v;
    else if ((v = after(d, "Option : ")) !== null) b.ready = /prêt/i.test(v);
    else if ((v = after(d, "Couverture : ")) !== null) b.coverRaw = v;
    else if (d.startsWith("Pages (")) b.pages = d.split(" : ").slice(1).join(" : ").split(", ").map((x) => x.trim()).filter(Boolean);
    else if (d === "Emballage cadeau") b.gift = true;
    else if ((v = after(d, "Précisions : ")) !== null) b.notes = v;
    else b.extra.push(d);
  }
  return b;
}

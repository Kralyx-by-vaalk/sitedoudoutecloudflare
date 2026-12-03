/** Article personnalisé ? (livret sur mesure, ou prénom saisi) : pas de droit de rétractation, mais la garantie légale reste valable. */
export const isPersonalizedLine = (slug: string | null | undefined, name: string, details: string[]) =>
  slug === "livret-sur-mesure" || name === "Livret personnalisé" || details.some((d) => /^Prénom : /.test(d) && !/sans prénom/i.test(d));

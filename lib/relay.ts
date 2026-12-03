// Point relais Mondial Relay choisi par le client. Pur (client + serveur).
export type RelayPoint = { id: string; name: string; address: string; zip: string; city: string; country: string };

const t = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");

/** Nettoie un point relais venant du navigateur. null = invalide. L'identifiant est facultatif (saisie manuelle). */
export function sanitizeRelay(v: unknown): RelayPoint | null {
  if (!v || typeof v !== "object") return null;
  const r = v as Record<string, unknown>;
  const id = t(r.id, 12).replace(/[^A-Za-z0-9]/g, "");
  const name = t(r.name, 80);
  const address = t(r.address, 160);
  const zip = t(r.zip, 5);
  const city = t(r.city, 60);
  if (!name || !address || !/^\d{5}$/.test(zip) || !city) return null;
  return { id, name, address, zip, city, country: "FR" };
}

export const relayText = (r: RelayPoint) => `${r.name}\n${r.address}\n${r.zip} ${r.city}`;

/** Point relais enregistré dans le compte d'un client (carnet d'adresses). Le premier de la liste est le « par défaut ». */
export type SavedAddress = { id: string; label: string; relay: RelayPoint; isDefault: boolean };

const norm = (s: string) => s.toLowerCase().replace(/\s+/g, " ").trim();
/** Même point relais ? (code postal + nom + adresse, sans tenir compte de la casse ni des espaces.) */
export const sameRelay = (a: RelayPoint, b: RelayPoint) => a.zip === b.zip && norm(a.name) === norm(b.name) && norm(a.address) === norm(b.address);

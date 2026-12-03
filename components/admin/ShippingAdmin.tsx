"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { euro } from "@/lib/catalog";
import { shippingPrice, type Carrier, type ShippingConfig } from "@/lib/shipping";

type TierD = { id: string; maxKg: string; price: string };
type CarrierD = { id: string; name: string; delay: string; enabled: boolean; freeFrom: string; tiers: TierD[] };

const uid = () => Math.random().toString(36).slice(2, 10);
const n = (v: number) => String(v).replace(".", ",");
const parse = (s: string) => Number(s.replace(",", ".").trim());

const toDraft = (c: Carrier): CarrierD => ({
  id: c.id, name: c.name, delay: c.delay, enabled: c.enabled, freeFrom: c.freeFrom === null ? "" : n(c.freeFrom),
  tiers: c.tiers.map((t) => ({ id: t.id, maxKg: n(t.maxKg), price: n(t.price) })),
});
const toPayload = (list: CarrierD[], packagingG: string) => ({
  packagingG,
  carriers: list.map((c) => ({ ...c, freeFrom: c.freeFrom.trim() === "" ? null : c.freeFrom, tiers: c.tiers.map((t) => ({ id: t.id, maxKg: t.maxKg, price: t.price })) })),
});
const toCarrier = (c: CarrierD): Carrier => ({
  id: c.id, name: c.name, delay: c.delay, enabled: c.enabled, freeFrom: c.freeFrom.trim() === "" || isNaN(parse(c.freeFrom)) ? null : parse(c.freeFrom),
  tiers: c.tiers.filter((t) => parse(t.maxKg) > 0 && parse(t.price) >= 0).map((t) => ({ id: t.id, maxKg: parse(t.maxKg), price: parse(t.price) })),
});

export default function ShippingAdmin({ initial, missingWeight }: { initial: ShippingConfig; missingWeight: number }) {
  const router = useRouter();
  const [list, setList] = useState<CarrierD[]>(() => initial.carriers.map(toDraft));
  const [packaging, setPackaging] = useState(() => n(initial.packagingG ?? 0));
  const [saved, setSaved] = useState(() => JSON.stringify(toPayload(initial.carriers.map(toDraft), n(initial.packagingG ?? 0))));
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [testG, setTestG] = useState("");
  const [testCart, setTestCart] = useState("");

  const dirty = JSON.stringify(toPayload(list, packaging)) !== saved;

  const patch = (id: string, f: (c: CarrierD) => CarrierD) => setList((l) => l.map((c) => (c.id === id ? f(c) : c)));
  const addCarrier = () => setList((l) => [...l, { id: uid(), name: "", delay: "", enabled: true, freeFrom: "", tiers: [{ id: uid(), maxKg: "", price: "" }] }]);
  const removeCarrier = (c: CarrierD) => {
    if (window.confirm(`Supprimer le transporteur « ${c.name || "sans nom"} » et ses tarifs ?`)) setList((l) => l.filter((x) => x.id !== c.id));
  };
  const addTier = (id: string) => patch(id, (c) => ({ ...c, tiers: [...c.tiers, { id: uid(), maxKg: "", price: "" }] }));
  const setTier = (cid: string, tid: string, k: "maxKg" | "price", v: string) => patch(cid, (c) => ({ ...c, tiers: c.tiers.map((t) => (t.id === tid ? { ...t, [k]: v } : t)) }));
  const removeTier = (cid: string, tid: string) => patch(cid, (c) => ({ ...c, tiers: c.tiers.filter((t) => t.id !== tid) }));
  const sortTiers = (cid: string) => patch(cid, (c) => ({ ...c, tiers: [...c.tiers].sort((a, b) => parse(a.maxKg) - parse(b.maxKg)) }));

  const save = async () => {
    setBusy(true);
    setMsg(null);
    try {
      const r = await fetch("/api/admin/shipping", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(toPayload(list, packaging)) });
      const data = await r.json().catch(() => ({}));
      if (r.status === 401) {
        router.refresh();
        throw new Error("Session expirée, reconnectez-vous.");
      }
      if (!r.ok) throw new Error(data.error ?? "Une erreur est survenue.");
      const next = (data.config as ShippingConfig).carriers.map(toDraft);
      const pk = n((data.config as ShippingConfig).packagingG ?? 0);
      setList(next);
      setPackaging(pk);
      setSaved(JSON.stringify(toPayload(next, pk)));
      setMsg({ ok: true, text: "Tarifs enregistrés ✓" });
      setTimeout(() => setMsg(null), 3000);
    } catch (e) {
      setMsg({ ok: false, text: (e as Error).message });
    }
    setBusy(false);
  };

  // Même calcul qu'au paiement : poids des articles + emballage (une fois), puis tranche du transporteur.
  const itemsG = parse(testG);
  const pkG = packaging.trim() === "" || isNaN(parse(packaging)) ? 0 : parse(packaging);
  const totalKg = (itemsG + pkG) / 1000;
  const cart = testCart.trim() === "" ? 0 : parse(testCart);
  const results = useMemo(
    () => (testG.trim() !== "" && itemsG >= 0 ? list.map((c) => ({ c, price: shippingPrice(toCarrier(c), totalKg, isNaN(cart) ? 0 : cart) })) : []),
    [list, testG, itemsG, totalKg, cart],
  );

  return (
    <div className="space-y-6 pb-28">
      {msg && (
        <div role="status" className={`fixed inset-x-4 top-4 z-[70] mx-auto max-w-md rounded-2xl border-[2.5px] border-ink px-4 py-3 text-center font-bold shadow-[4px_4px_0_#3E3560] ${msg.ok ? "bg-mint" : "bg-rose"}`}>
          {msg.text}
          {!msg.ok && <button type="button" className="ml-3 underline" onClick={() => setMsg(null)}>Fermer</button>}
        </div>
      )}

      <p className="sticker rounded-2xl bg-butter p-4 text-[0.95rem]">
        Au paiement, le site additionne le <b>poids des articles</b> du panier et le <b>poids de l’emballage</b>, puis propose les transporteurs dont une tranche couvre ce poids total (« jusqu’à X kg, Y € »). Le client choisit parmi ceux-là. Si aucun transporteur n’est actif, l’ancien forfait de <code>lib/site.ts</code> s’applique.
        {missingWeight > 0 && <> <b>{missingWeight} article{missingWeight > 1 ? "s" : ""}</b> n’{missingWeight > 1 ? "ont" : "a"} pas de poids renseigné et compte{missingWeight > 1 ? "nt" : ""} pour 0 g.</>}
      </p>

      <section className="sticker rounded-[28px] bg-white p-5 md:p-6">
        <h2 className="text-xl font-bold">Emballage</h2>
        <div className="mt-3 max-w-xs">
          <label htmlFor="pack" className="mb-1 block font-bold">Poids de l’emballage (g)</label>
          <input id="pack" className="field" inputMode="numeric" value={packaging} placeholder="80" onChange={(e) => setPackaging(e.target.value)} />
          <p className="mt-1 text-sm text-ink-soft">Carton, bulle, adhésif… Ajouté une seule fois au poids de chaque commande, pour tous les transporteurs.</p>
        </div>
      </section>

      {list.length === 0 && <p className="py-6 text-center text-ink-soft">Aucun transporteur pour l’instant.</p>}

      {list.map((c) => {
        const sorted = [...c.tiers].every((t, i, a) => i === 0 || parse(t.maxKg) >= parse(a[i - 1].maxKg));
        return (
          <section key={c.id} className={`sticker rounded-[28px] bg-white p-5 md:p-6 ${c.enabled ? "" : "opacity-70"}`}>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor={`n-${c.id}`} className="mb-1 block font-bold">Transporteur</label>
                <input id={`n-${c.id}`} className="field" value={c.name} maxLength={60} placeholder="Mondial Relay, Colissimo…" onChange={(e) => patch(c.id, (x) => ({ ...x, name: e.target.value }))} />
              </div>
              <div>
                <label htmlFor={`d-${c.id}`} className="mb-1 block font-bold">Délai <span className="text-sm font-normal text-ink-soft">optionnel</span></label>
                <input id={`d-${c.id}`} className="field" value={c.delay} maxLength={80} placeholder="3 à 5 jours ouvrés" onChange={(e) => patch(c.id, (x) => ({ ...x, delay: e.target.value }))} />
              </div>
              <div>
                <label htmlFor={`f-${c.id}`} className="mb-1 block font-bold">Livraison offerte dès <span className="text-sm font-normal text-ink-soft">€, vide = jamais</span></label>
                <input id={`f-${c.id}`} className="field" inputMode="decimal" value={c.freeFrom} placeholder="70" onChange={(e) => patch(c.id, (x) => ({ ...x, freeFrom: e.target.value }))} />
              </div>
              <label className="flex cursor-pointer items-center gap-3 self-end rounded-2xl p-1 sm:pb-3">
                <input type="checkbox" className="h-6 w-6 shrink-0 accent-[#3E3560]" checked={c.enabled} onChange={(e) => patch(c.id, (x) => ({ ...x, enabled: e.target.checked }))} />
                <span className="font-bold">Proposé aux clients</span>
              </label>
            </div>

            <h3 className="mb-2 mt-6 text-lg font-bold">Tarifs selon le poids</h3>
            {c.tiers.length === 0 ? (
              <p className="text-ink-soft">Aucune tranche : ce transporteur ne pourra livrer aucun colis.</p>
            ) : (
              <ul className="space-y-2">
                {c.tiers.map((t, i) => {
                  const prev = i === 0 ? "0" : c.tiers[i - 1].maxKg || "…";
                  return (
                    <li key={t.id} className="flex flex-wrap items-center gap-2 rounded-2xl bg-page p-2">
                      <span className="w-full text-sm text-ink-soft sm:w-auto sm:min-w-[110px]">de {prev} à…</span>
                      <label className="flex items-center gap-2">
                        <span className="sr-only">Poids maximum en kg</span>
                        <input className="field !w-24 !min-h-[44px]" inputMode="decimal" value={t.maxKg} placeholder="0,5" onChange={(e) => setTier(c.id, t.id, "maxKg", e.target.value)} onBlur={() => sortTiers(c.id)} />
                        <span className="font-bold">kg</span>
                      </label>
                      <label className="flex items-center gap-2">
                        <span className="sr-only">Prix en euros</span>
                        <input className="field !w-24 !min-h-[44px]" inputMode="decimal" value={t.price} placeholder="4,90" onChange={(e) => setTier(c.id, t.id, "price", e.target.value)} />
                        <span className="font-bold">€</span>
                      </label>
                      <button type="button" className="ml-auto min-h-[44px] px-2 text-sm font-bold text-red-700 underline" onClick={() => removeTier(c.id, t.id)}>Retirer</button>
                    </li>
                  );
                })}
              </ul>
            )}
            {!sorted && <p className="mt-2 text-sm text-ink-soft">Les tranches seront classées par poids à l’enregistrement.</p>}
            <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
              <button type="button" className="btn btn-soft !min-h-[44px] !px-5 !text-base" onClick={() => addTier(c.id)}>+ Ajouter une tranche</button>
              <button type="button" className="min-h-[44px] font-bold text-red-700 underline underline-offset-4" onClick={() => removeCarrier(c)}>Supprimer ce transporteur</button>
            </div>
          </section>
        );
      })}

      <button type="button" className="btn btn-mint" onClick={addCarrier}>+ Ajouter un transporteur</button>

      <section className="sticker rounded-[28px] bg-white p-5 md:p-6">
        <h2 className="text-xl font-bold">Tester un poids</h2>
        <p className="mt-1 text-sm text-ink-soft">Même calcul qu’au paiement : l’emballage est ajouté automatiquement.</p>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="tg" className="mb-1 block font-bold">Poids des articles (g)</label>
            <input id="tg" className="field" inputMode="numeric" value={testG} onChange={(e) => setTestG(e.target.value)} placeholder="800" />
          </div>
          <div>
            <label htmlFor="tcart" className="mb-1 block font-bold">Montant du panier (€) <span className="text-sm font-normal text-ink-soft">optionnel</span></label>
            <input id="tcart" className="field" inputMode="decimal" value={testCart} onChange={(e) => setTestCart(e.target.value)} placeholder="25" />
          </div>
        </div>
        {results.length > 0 && <p className="mt-4 font-bold">Poids retenu : {totalKg.toLocaleString("fr-FR", { maximumFractionDigits: 3 })} kg <span className="font-normal text-ink-soft">(articles + {pkG} g d’emballage)</span></p>}
        {results.length > 0 && (
          <ul className="mt-2 space-y-1">
            {results.map(({ c, price }) => (
              <li key={c.id} className="flex justify-between gap-3 border-b border-ink/15 py-1.5">
                <span className="font-bold">{c.name || "Sans nom"}</span>
                <span>{!c.enabled ? "désactivé" : price === null ? "indisponible (hors tranches)" : price === 0 ? "offerte" : euro(price)}</span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <div className="fixed inset-x-0 bottom-0 z-40 flex items-center gap-3 border-t-[3px] border-ink bg-white px-4 pt-3" style={{ paddingBottom: "max(0.75rem, env(safe-area-inset-bottom))" }}>
        <p className="min-w-0 flex-1 text-sm font-bold">{dirty ? "Modifications non enregistrées" : "Tout est enregistré"}</p>
        <button type="button" className="btn btn-mint !min-h-[48px]" aria-busy={busy} disabled={busy || !dirty} onClick={save}>{busy ? "Enregistrement…" : "Enregistrer"}</button>
      </div>
    </div>
  );
}

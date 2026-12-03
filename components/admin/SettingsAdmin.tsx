"use client";

import { useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import Logo from "@/components/Logo";
import type { ShopSettings } from "@/lib/settings";
import { TINT_HEX, type Tint } from "@/lib/themes";

type Draft = { ready: string; gift: string; backText: string; backTint: Tint };

const n = (v: number) => String(v).replace(".", ",");
const TINT_LABEL: Record<Tint, string> = { rose: "Rose", mint: "Menthe", sky: "Ciel", butter: "Beurre", lavender: "Lavande", peach: "Pêche" };

const toDraft = (s: ShopSettings): Draft => ({ ready: n(s.readyToUseExtra), gift: n(s.giftWrapPrice), backText: s.backText, backTint: s.backTint });
const payload = (d: Draft) => ({ readyToUseExtra: d.ready, giftWrapPrice: d.gift, backText: d.backText, backTint: d.backTint });

function Card({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) {
  return (
    <section className="sticker rounded-[28px] bg-white p-5 md:p-6">
      <h2 className="text-xl font-bold">{title}</h2>
      {hint && <p className="mt-1 text-sm text-ink-soft">{hint}</p>}
      <div className="mt-4">{children}</div>
    </section>
  );
}

function PriceRow({ id, label, sub, value, onChange }: { id: string; label: string; sub?: string; value: string; onChange: (v: string) => void }) {
  return (
    <li className="flex items-center justify-between gap-3 border-b border-ink/10 py-2 last:border-0">
      <label htmlFor={id} className="min-w-0 flex-1">
        <span className="block font-bold leading-tight">{label}</span>
        {sub && <span className="text-sm text-ink-soft">{sub}</span>}
      </label>
      <span className="flex shrink-0 items-center gap-2">
        <input id={id} className="field !w-24 !min-h-[44px]" inputMode="decimal" value={value} onChange={(e) => onChange(e.target.value)} />
        <span className="font-bold">€</span>
      </span>
    </li>
  );
}

export default function SettingsAdmin({ initial }: { initial: ShopSettings }) {
  const router = useRouter();
  const [d, setD] = useState<Draft>(() => toDraft(initial));
  const [saved, setSaved] = useState(() => JSON.stringify(payload(toDraft(initial))));
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const dirty = JSON.stringify(payload(d)) !== saved;

  const save = async () => {
    setBusy(true);
    setMsg(null);
    try {
      const r = await fetch("/api/admin/settings", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload(d)) });
      const data = await r.json().catch(() => ({}));
      if (r.status === 401) {
        router.refresh();
        throw new Error("Session expirée, reconnectez-vous.");
      }
      if (!r.ok) throw new Error(data.error ?? "Une erreur est survenue.");
      const next = toDraft(data.settings as ShopSettings);
      setD(next);
      setSaved(JSON.stringify(payload(next)));
      setMsg({ ok: true, text: "Réglages enregistrés ✓" });
      setTimeout(() => setMsg(null), 3000);
    } catch (e) {
      setMsg({ ok: false, text: (e as Error).message });
    }
    setBusy(false);
  };

  return (
    <div className="space-y-6 pb-28">
      {msg && (
        <div role="status" className={`fixed inset-x-4 top-4 z-[70] mx-auto max-w-md rounded-2xl border-[2.5px] border-ink px-4 py-3 text-center font-bold shadow-[4px_4px_0_#3E3560] ${msg.ok ? "bg-mint" : "bg-rose"}`}>
          {msg.text}
          {!msg.ok && <button type="button" className="ml-3 underline" onClick={() => setMsg(null)}>Fermer</button>}
        </div>
      )}

      <p className="sticker rounded-2xl bg-butter p-4 text-[0.95rem]">
        Les prix des <b>articles</b> se règlent dans l’onglet Articles, les <b>frais de port</b> dans Livraison, et les <b>couvertures et pages du livret</b> (prix, images, ajout, suppression) dans Livrets. Ici : les suppléments et la dernière page du livret. Le site, le panier et le paiement les utilisent immédiatement.
      </p>

      <Card title="Suppléments">
        <ul>
          <PriceRow id="ready" label="Prêt à l’emploi" sub="Pièces découpées, plastifiées et scratchées. Ajouté au livret ou à l’article." value={d.ready} onChange={(v) => setD({ ...d, ready: v })} />
          <PriceRow id="gift" label="Emballage cadeau" sub="Option du configurateur de livrets." value={d.gift} onChange={(v) => setD({ ...d, gift: v })} />
        </ul>
      </Card>

      <Card title="Dernière page du livret" hint="La page de fin, visible quand le client feuillette son livret à l’étape « Récap ». Le logo s’affiche toujours.">
        <div className="grid items-start gap-5 sm:grid-cols-[160px_1fr]">
          <div className="sticker aspect-[3/4] w-40 overflow-hidden rounded-3xl" style={{ background: TINT_HEX[d.backTint] }}>
            <div className="flex h-full flex-col items-center justify-center gap-2 p-3 text-center">
              <Logo className="h-16" />
              {d.backText && <p className="font-display text-sm font-semibold">{d.backText}</p>}
            </div>
          </div>
          <div className="space-y-4">
            <div>
              <label htmlFor="back-text" className="mb-1 block font-bold">Texte <span className="text-sm font-normal text-ink-soft">(vide = aucun texte)</span></label>
              <input id="back-text" className="field" maxLength={80} value={d.backText} onChange={(e) => setD({ ...d, backText: e.target.value })} placeholder="Préparé à la main, avec amour." />
            </div>
            <fieldset>
              <legend className="mb-2 font-bold">Couleur de fond</legend>
              <div className="flex flex-wrap gap-2">
                {(Object.keys(TINT_HEX) as Tint[]).map((t) => (
                  <button key={t} type="button" aria-label={TINT_LABEL[t]} aria-pressed={d.backTint === t} onClick={() => setD({ ...d, backTint: t })} className={`h-11 w-11 rounded-full border-[3px] ${d.backTint === t ? "border-ink" : "border-transparent"}`} style={{ background: TINT_HEX[t] }} />
                ))}
              </div>
            </fieldset>
          </div>
        </div>
      </Card>

      <div className="fixed inset-x-0 bottom-0 z-40 flex items-center gap-3 border-t-[3px] border-ink bg-white px-4 pt-3" style={{ paddingBottom: "max(0.75rem, env(safe-area-inset-bottom))" }}>
        <p className="min-w-0 flex-1 text-sm font-bold">{dirty ? "Modifications non enregistrées" : "Tout est enregistré"}</p>
        <button type="button" className="btn btn-mint !min-h-[48px]" aria-busy={busy} disabled={busy || !dirty} onClick={save}>{busy ? "Enregistrement…" : "Enregistrer"}</button>
      </div>
    </div>
  );
}

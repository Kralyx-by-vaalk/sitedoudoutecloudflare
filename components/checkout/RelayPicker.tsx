"use client";

import { useEffect, useRef, useState } from "react";
import { sanitizeRelay, type RelayPoint } from "@/lib/relay";

/* Widget officiel Mondial Relay (carte Leaflet + jQuery). Code enseigne : NEXT_PUBLIC_MR_BRAND (8 caractères max).
   « BDTEST » = enseigne de test fournie par Mondial Relay ; à remplacer par celle de votre compte. */
const BRAND = (process.env.NEXT_PUBLIC_MR_BRAND ?? "BDTEST").padEnd(8, " ");
const JQUERY = "https://code.jquery.com/jquery-3.7.1.min.js";
const LEAFLET_JS = "https://unpkg.com/leaflet@1.9.4/dist/leaflet.js";
const LEAFLET_CSS = "https://unpkg.com/leaflet@1.9.4/dist/leaflet.css";
const MR_JS = "https://widget.mondialrelay.com/parcelshop-picker/jquery.plugin.mondialrelay.parcelshoppicker.min.js";

type MRData = { ID?: string; Nom?: string; Adresse1?: string; Adresse2?: string; CP?: string; Ville?: string };
type JQ = ((sel: string | Element) => { empty: () => { MR_ParcelShopPicker: (o: Record<string, unknown>) => void } }) & Record<string, unknown>;

const loaded = new Map<string, Promise<void>>();
function loadScript(src: string) {
  let p = loaded.get(src);
  if (!p) {
    p = new Promise<void>((ok, ko) => {
      const s = document.createElement("script");
      s.src = src;
      s.async = false;
      s.onload = () => ok();
      s.onerror = () => { loaded.delete(src); ko(new Error(src)); };
      document.head.appendChild(s);
    });
    loaded.set(src, p);
  }
  return p;
}
function loadCss(href: string) {
  if (document.querySelector(`link[href="${href}"]`)) return;
  const l = document.createElement("link");
  l.rel = "stylesheet";
  l.href = href;
  document.head.appendChild(l);
}

export default function RelayPicker({ value, onChange }: { value: RelayPoint | null; onChange: (r: RelayPoint | null) => void }) {
  const [cp, setCp] = useState("");
  const [manual, setManual] = useState(false);
  const [loadErr, setLoadErr] = useState(false);
  const [m, setM] = useState({ id: "", name: "", address: "", zip: "", city: "" });
  const [mErr, setMErr] = useState("");
  const zone = useRef<HTMLDivElement>(null);
  const validCp = /^\d{5}$/.test(cp);

  useEffect(() => {
    if (value || manual || !validCp) return;
    let off = false;
    setLoadErr(false);
    (async () => {
      try {
        loadCss(LEAFLET_CSS);
        const w = window as unknown as { jQuery?: JQ; L?: unknown };
        if (!w.jQuery) await loadScript(JQUERY);
        if (!w.L) await loadScript(LEAFLET_JS);
        await loadScript(MR_JS);
        if (off || !zone.current || !w.jQuery) return;
        w.jQuery(zone.current).empty().MR_ParcelShopPicker({
          Target: "#mr-target",
          Brand: BRAND,
          Country: "FR",
          PostCode: cp,
          ColLivMod: "24R",
          NbResults: "7",
          Responsive: true,
          ShowResultsOnMap: true,
          OnParcelShopSelected: (d: MRData) => {
            const r = sanitizeRelay({ id: d.ID, name: d.Nom, address: [d.Adresse1, d.Adresse2].filter(Boolean).join(", "), zip: d.CP, city: d.Ville });
            if (r) onChange(r);
          },
        });
      } catch {
        if (!off) setLoadErr(true);
      }
    })();
    return () => {
      off = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [validCp, cp, value, manual]);

  if (value)
    return (
      <div className="rounded-2xl border-[2.5px] border-ink bg-lavender p-4">
        <p className="font-bold">Point Relais® sélectionné</p>
        <p className="mt-1 whitespace-pre-line">{`${value.name}\n${value.address}\n${value.zip} ${value.city}`}</p>
        <button type="button" onClick={() => onChange(null)} className="mt-2 min-h-[44px] underline underline-offset-2">Changer de point relais</button>
      </div>
    );

  const useManual = () => {
    const r = sanitizeRelay(m);
    if (!r) return setMErr("Renseignez le nom, l'adresse, un code postal à 5 chiffres et la ville.");
    setMErr("");
    onChange(r);
  };
  const mf = (k: keyof typeof m) => (e: React.ChangeEvent<HTMLInputElement>) => setM({ ...m, [k]: e.target.value });

  return (
    <div className="space-y-3">
      {!manual && (
        <>
          <div>
            <label htmlFor="mr-cp" className="mb-1 block font-bold">Votre code postal</label>
            <input id="mr-cp" inputMode="numeric" maxLength={5} className="field max-w-[200px]" value={cp} onChange={(e) => setCp(e.target.value.replace(/\D/g, ""))} autoComplete="postal-code" placeholder="ex. 75001" />
          </div>
          <input id="mr-target" type="hidden" />
          {!validCp && <p className="text-sm text-ink-soft">Entrez votre code postal pour afficher la carte des points relais proches.</p>}
          {validCp && !loadErr && <div ref={zone} className="min-h-[480px] w-full overflow-hidden rounded-2xl border-2 border-ink bg-white" />}
          {loadErr && <p role="alert" className="font-bold text-red-700">La carte n&rsquo;a pas pu se charger. Vous pouvez saisir votre point relais à la main.</p>}
        </>
      )}
      {manual && (
        <div className="space-y-3 rounded-2xl border-2 border-ink bg-white p-4">
          <div><label htmlFor="mm-name" className="mb-1 block font-bold">Nom du point relais</label><input id="mm-name" className="field" value={m.name} onChange={mf("name")} /></div>
          <div><label htmlFor="mm-adr" className="mb-1 block font-bold">Adresse</label><input id="mm-adr" className="field" value={m.address} onChange={mf("address")} /></div>
          <div className="grid grid-cols-[120px_1fr] gap-3">
            <div><label htmlFor="mm-zip" className="mb-1 block font-bold">Code postal</label><input id="mm-zip" inputMode="numeric" maxLength={5} className="field" value={m.zip} onChange={mf("zip")} /></div>
            <div><label htmlFor="mm-city" className="mb-1 block font-bold">Ville</label><input id="mm-city" className="field" value={m.city} onChange={mf("city")} /></div>
          </div>
          <div><label htmlFor="mm-id" className="mb-1 block font-bold">Numéro du point relais (facultatif)</label><input id="mm-id" className="field max-w-[200px]" value={m.id} onChange={mf("id")} /></div>
          {mErr && <p role="alert" className="font-bold text-red-700">{mErr}</p>}
          <button type="button" onClick={useManual} className="btn btn-soft">Utiliser ce point relais</button>
        </div>
      )}
      <button type="button" onClick={() => setManual((v) => !v)} className="min-h-[44px] text-sm underline underline-offset-2">
        {manual ? "← Revenir à la carte" : "Saisir mon point relais à la main"}
      </button>
    </div>
  );
}

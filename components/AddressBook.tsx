"use client";

import { useEffect, useRef, useState } from "react";
import Spinner from "./Spinner";
import RelayPicker from "./checkout/RelayPicker";
import { useAddresses } from "./useAddresses";
import type { RelayPoint, SavedAddress } from "@/lib/relay";

const SUGGESTIONS = ["Maison", "Travail", "Famille", "Grands-parents"];
const MAX = 10;

/** « Mes adresses de livraison » : points relais enregistrés. Ils s'ajoutent tout seuls à chaque commande ; on peut aussi en ajouter, renommer, choisir celui par défaut. */
export default function AddressBook() {
  const { list, setList, error, call } = useAddresses();
  const [adding, setAdding] = useState(false);
  const [relay, setRelay] = useState<RelayPoint | null>(null);
  const [label, setLabel] = useState("");
  const [makeDefault, setMakeDefault] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [editLabel, setEditLabel] = useState("");
  const [pending, setPending] = useState<string | null>(null);
  const busy = pending !== null;
  const msgTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(msgTimer.current), []);
  const [msg, setMsg] = useState<{ ok: boolean; t: string } | null>(null);

  /** key = ce qui tourne (ex. « default:ID »). `optimistic` change l'écran tout de suite ; on revient en arrière si le serveur refuse. */
  const run = async (key: string, fn: () => Promise<string | null>, okText?: string, optimistic?: (l: SavedAddress[]) => SavedAddress[]) => {
    const before = list;
    setPending(key);
    setMsg(null);
    clearTimeout(msgTimer.current);
    if (optimistic && before) setList(optimistic(before));
    const err = await fn();
    if (err && optimistic && before) setList(before);
    setMsg(err ? { ok: false, t: err } : okText ? { ok: true, t: okText } : null);
    if (!err && okText) msgTimer.current = setTimeout(() => setMsg(null), 3500);
    setPending(null);
    return !err;
  };

  const closeAdd = () => {
    setAdding(false);
    setRelay(null);
    setLabel("");
    setMakeDefault(false);
  };
  const add = async () => {
    if (!relay) return;
    if (await run("add", () => call("POST", { relay, label, makeDefault }), "Adresse enregistrée.")) closeAdd();
  };
  const rename = async (id: string) => {
    const l = editLabel.trim();
    setEditId(null); // le nouveau nom s'affiche tout de suite ; on rouvre le champ si ça échoue
    const ok = await run(`rename:${id}`, () => call("PATCH", { id, label: l }), "Nom modifié.", (cur) => cur.map((a) => (a.id === id ? { ...a, label: l } : a)));
    if (!ok) { setEditId(id); setEditLabel(l); }
  };
  const makeDef = (id: string) =>
    void run(`default:${id}`, () => call("PATCH", { id, isDefault: true }), "Adresse par défaut modifiée.", (cur) =>
      cur.map((a) => ({ ...a, isDefault: a.id === id })).sort((x, y) => Number(y.isDefault) - Number(x.isDefault)));
  const remove = (id: string, name: string) => {
    if (!window.confirm(`Supprimer « ${name} » de votre carnet d'adresses ?`)) return;
    void run(`delete:${id}`, () => call("DELETE", undefined, `?id=${encodeURIComponent(id)}`), "Adresse supprimée.", (cur) => cur.filter((a) => a.id !== id));
  };
  const lnk = "inline-flex min-h-[44px] items-center gap-2 font-bold underline underline-offset-4";

  return (
    <section className="sticker blob-c bg-white p-6" aria-labelledby="ab-title">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 id="ab-title" className="text-2xl font-bold">Mes adresses de livraison</h2>
          <p className="mt-1 max-w-xl text-ink-soft">Vos points relais Mondial Relay. Ils sont <strong>enregistrés automatiquement</strong> à chaque commande : plus besoin de les rechercher la fois suivante.</p>
        </div>
        {!adding && (list?.length ?? 0) < MAX && <button type="button" className="btn btn-mint !min-h-[48px] !text-base" onClick={() => setAdding(true)}>+ Ajouter un point relais</button>}
      </div>

      {msg && <p role={msg.ok ? "status" : "alert"} className={`mt-3 font-bold ${msg.ok ? "text-green-800" : "text-red-700"}`}>{msg.t}</p>}
      {error && <p role="alert" className="mt-3 font-bold text-red-700">{error}</p>}

      {list === null ? (
        <p className="mt-4 flex items-center gap-2 text-ink-soft" role="status"><Spinner />Chargement…</p>
      ) : list.length === 0 && !adding ? (
        <div className="mt-4 rounded-2xl border-2 border-dashed border-ink/40 bg-lavender/50 p-5 text-center">
          <p className="font-bold">Aucune adresse pour l&rsquo;instant</p>
          <p className="mt-1 text-sm text-ink-soft">Passez une commande : votre point relais sera mémorisé. Ou ajoutez-en un maintenant.</p>
        </div>
      ) : (
        <ul className="mt-4 grid gap-4 md:grid-cols-2">
          {list.map((a) => (
            <li key={a.id} aria-busy={pending?.endsWith(`:${a.id}`) || undefined} className={`rounded-2xl border-[2.5px] border-ink p-4 transition-colors ${a.isDefault ? "bg-lavender" : "bg-white"} ${pending?.endsWith(`:${a.id}`) ? "is-pending" : ""}`}>
              <div className="flex flex-wrap items-center gap-2">
                {editId === a.id ? (
                  <form className="flex w-full gap-2" onSubmit={(e) => { e.preventDefault(); void rename(a.id); }}>
                    <input className="field !min-h-[44px] min-w-0 flex-1" value={editLabel} maxLength={40} autoFocus onChange={(e) => setEditLabel(e.target.value)} aria-label="Nom de l'adresse" />
                    <button type="submit" disabled={busy || !editLabel.trim()} className="btn btn-mint !min-h-[44px] !px-4 !text-base">OK</button>
                    <button type="button" className="min-h-[44px] px-2 underline underline-offset-4" onClick={() => setEditId(null)}>Annuler</button>
                  </form>
                ) : (
                  <>
                    <h3 className="font-display text-xl font-bold">{a.label}</h3>
                    {a.isDefault && <span className="rounded-full border-2 border-ink bg-white px-3 text-sm font-bold">Par défaut</span>}
                  </>
                )}
              </div>
              <p className="mt-2 whitespace-pre-line">{`${a.relay.name}\n${a.relay.address}\n${a.relay.zip} ${a.relay.city}`}</p>
              {editId !== a.id && (
                <div className="mt-2 flex flex-wrap gap-x-4">
                  {!a.isDefault && <button type="button" disabled={busy} className={lnk} onClick={() => makeDef(a.id)}>{pending === `default:${a.id}` && <Spinner />}Définir par défaut</button>}
                  <button type="button" disabled={busy} className={lnk} onClick={() => { setEditId(a.id); setEditLabel(a.label); }}>Renommer</button>
                  <button type="button" disabled={busy} className={`${lnk} text-red-700`} onClick={() => remove(a.id, a.label)}>{pending === `delete:${a.id}` && <Spinner />}{pending === `delete:${a.id}` ? "Suppression…" : "Supprimer"}</button>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}

      {adding && (
        <div className={`mt-5 space-y-4 rounded-2xl border-[2.5px] border-ink bg-page p-4 ${pending === "add" ? "is-pending" : ""}`}>
          <h3 className="text-xl font-bold">Nouveau point relais</h3>
          <div>
            <label htmlFor="ab-label" className="mb-1 block font-bold">Nom de l&rsquo;adresse <span className="font-normal text-ink-soft">(facultatif)</span></label>
            <input id="ab-label" className="field max-w-sm" maxLength={40} value={label} onChange={(e) => setLabel(e.target.value)} placeholder="ex. Maison" />
            <div className="mt-2 flex flex-wrap gap-2">
              {SUGGESTIONS.map((s) => <button key={s} type="button" className="chip !min-h-[40px] !px-4 !text-base" aria-pressed={label === s} onClick={() => setLabel(s)}>{s}</button>)}
            </div>
          </div>
          <RelayPicker value={relay} onChange={setRelay} />
          <label className="flex cursor-pointer items-center gap-3">
            <input type="checkbox" className="h-6 w-6 accent-[#3E3560]" checked={makeDefault || (list?.length ?? 0) === 0} disabled={(list?.length ?? 0) === 0} onChange={(e) => setMakeDefault(e.target.checked)} />
            <span className="font-bold">En faire mon adresse par défaut</span>
          </label>
          <div className="flex flex-wrap gap-3">
            <button type="button" className="btn btn-soft" disabled={busy} onClick={closeAdd}>Annuler</button>
            <button type="button" className="btn" aria-busy={pending === "add"} disabled={!relay || busy} onClick={() => void add()}>{pending === "add" ? "Enregistrement…" : "Enregistrer"}</button>
          </div>
        </div>
      )}
    </section>
  );
}

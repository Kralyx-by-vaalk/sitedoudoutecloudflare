"use client";

import { useRouter } from "next/navigation";
import { useMemo, useRef, useState, type ReactNode } from "react";
import CoverArt from "@/components/CoverArt";
import SheetArt from "@/components/SheetArt";
import { DEFAULT_CATEGORIES, GENDERS, NAME_POS, categoriesOf, type BookletCatalog, type Cover, type CustomCover, type Gender, type NamePos, type Sheet } from "@/lib/booklet";
import type { BookletKind } from "@/lib/booklet-validate";
import { euro } from "@/lib/catalog";
import { SHAPE_ORDER, THEMES, type Shape } from "@/lib/themes";
import { shrink } from "./shrink";
import { Check, Label, Section } from "./ui";

type Draft = {
  kind: BookletKind;
  id: string | null; // null = nouvel élément
  name: string;
  price: string;
  image: string;
  published: boolean;
  gender: Gender;
  theme: string;
  namePos: NamePos;
  desc: string;
  askTheme: boolean;
  category: string;
  personalized: boolean;
  shape: Shape;
};

const TITLES: Record<BookletKind, { tab: string; one: string; add: string; hint: string }> = {
  cover: {
    tab: "Couvertures",
    one: "couverture",
    add: "+ Nouvelle couverture",
    hint: "Les couvertures que le client choisit à la première étape de l’atelier. L’ordre ci-dessous est l’ordre d’affichage.",
  },
  custom: {
    tab: "Sur mesure",
    one: "couverture sur mesure",
    add: "+ Nouvelle couverture sur mesure",
    hint: "Les couvertures « à créer pour le client » (thème libre, à partir d’une photo…). Elles s’affichent sous les couvertures classiques.",
  },
  sheet: {
    tab: "Pages",
    one: "page",
    add: "+ Nouvelle page",
    hint: "Les pages (fiches d’activités) que le client ajoute à son livret. L’ordre ci-dessous est l’ordre d’affichage dans l’atelier.",
  },
};

const blank = (kind: BookletKind): Draft => ({
  kind, id: null, name: "", price: kind === "custom" ? "3" : "2", image: "", published: true, gender: "mixte",
  theme: THEMES[0].key, namePos: kind === "cover" ? "bottom" : "none", desc: "", askTheme: false, category: "", personalized: false, shape: "star",
});

const num = (v: number) => String(v).replace(".", ",");
const fromCover = (c: Cover): Draft => ({ ...blank("cover"), id: c.id, name: c.name, price: num(c.price), image: c.image ?? "", published: c.published, gender: c.gender, theme: c.theme, namePos: c.namePos });
const fromCustom = (c: CustomCover): Draft => ({ ...blank("custom"), id: c.id, name: c.name, price: num(c.price), image: c.image ?? "", published: c.published, theme: c.theme, desc: c.desc, askTheme: c.askTheme });
const fromSheet = (s: Sheet): Draft => ({
  ...blank("sheet"), id: s.id, name: s.name, price: num(s.price), image: s.image ?? "", published: s.published, gender: s.gender,
  category: s.category, personalized: !!s.personalized, namePos: s.namePos, shape: s.shape,
});

const payload = (d: Draft) => ({
  name: d.name, price: d.price, image: d.image, published: d.published, gender: d.gender, theme: d.theme,
  namePos: d.namePos, desc: d.desc, askTheme: d.askTheme, category: d.category, personalized: d.personalized, shape: d.shape,
});

const idsOf = (c: BookletCatalog, kind: BookletKind) => (kind === "sheet" ? c.sheets : kind === "cover" ? c.covers : c.customCovers).map((x) => x.id);

/** Même catalogue, avec la liste `kind` remise dans l'ordre de `ids`. */
function reordered(c: BookletCatalog, kind: BookletKind, ids: string[]): BookletCatalog {
  const sort = <T extends { id: string }>(list: T[]) => ids.map((id) => list.find((x) => x.id === id)).filter((x): x is T => !!x);
  return kind === "sheet" ? { ...c, sheets: sort(c.sheets) } : kind === "cover" ? { ...c, covers: sort(c.covers) } : { ...c, customCovers: sort(c.customCovers) };
}

function Preview({ d }: { d: Draft }) {
  if (d.kind === "sheet") {
    const sheet: Sheet = {
      id: d.id ?? "", name: d.name.trim() || "Nom de la page", category: d.category, gender: d.gender, price: 0,
      personalized: d.personalized, namePos: d.namePos, shape: d.shape, image: d.image || undefined, published: true,
    };
    return <SheetArt sheet={sheet} name="Camille" />;
  }
  return <CoverArt image={d.image || undefined} theme={d.theme} namePos={d.kind === "cover" ? d.namePos : "none"} name="Camille" showName />;
}

type Row = { id: string; name: string; sub: string; price: number; published: boolean; thumb: ReactNode; edit: () => void; draft: () => Draft };

export default function BookletAdmin({ initial }: { initial: BookletCatalog }) {
  const router = useRouter();
  const [catalog, setCatalog] = useState<BookletCatalog>(initial);
  const [kind, setKind] = useState<BookletKind>("cover");
  const [draft, setDraft] = useState<Draft | null>(null);
  const [q, setQ] = useState("");
  const [cat, setCat] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const categories = useMemo(() => categoriesOf(catalog.sheets), [catalog.sheets]);
  const say = (ok: boolean, text: string) => {
    setMsg({ ok, text });
    if (ok) setTimeout(() => setMsg((m) => (m?.text === text ? null : m)), 3000);
  };
  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => setDraft((d) => (d ? { ...d, [k]: v } : d));

  const call = async (url: string, init: RequestInit) => {
    const r = await fetch(url, init);
    const data = await r.json().catch(() => ({}));
    if (r.status === 401) {
      router.refresh();
      throw new Error("Session expirée, reconnectez-vous.");
    }
    if (!r.ok) throw new Error(data.error ?? "Une erreur est survenue.");
    return data as { booklet: BookletCatalog };
  };
  const post = (body: unknown) => call("/api/admin/booklet", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });

  const save = async (d: Draft, close: boolean) => {
    setBusy(true);
    try {
      const data = await post({ action: "save", kind: d.kind, item: payload(d), originalId: d.id });
      setCatalog(data.booklet);
      say(true, "Enregistré ✓");
      if (close) setDraft(null);
    } catch (e) {
      say(false, (e as Error).message);
    }
    setBusy(false);
  };

  const remove = async (k: BookletKind, id: string, name: string) => {
    if (!window.confirm(`Supprimer « ${name} » définitivement ?\n\nPour seulement la retirer du site, utilisez plutôt « Masquer ».`)) return;
    try {
      const data = await call(`/api/admin/booklet?kind=${k}&id=${encodeURIComponent(id)}`, { method: "DELETE" });
      setCatalog(data.booklet);
      setDraft(null);
      say(true, "Supprimé.");
    } catch (e) {
      say(false, (e as Error).message);
    }
  };

  /** Monte / descend un élément. Dans une liste filtrée, il passe devant ou derrière son voisin visible. */
  const move = async (k: BookletKind, shownIds: string[], id: string, dir: -1 | 1) => {
    const pos = shownIds.indexOf(id);
    const other = shownIds[pos + dir];
    if (pos < 0 || !other) return;
    const full = idsOf(catalog, k);
    const a = full.indexOf(id);
    const b = full.indexOf(other);
    const next = [...full];
    [next[a], next[b]] = [next[b], next[a]];
    const before = catalog;
    setCatalog(reordered(catalog, k, next));
    try {
      const data = await post({ action: "reorder", kind: k, ids: next });
      setCatalog(data.booklet);
    } catch (e) {
      setCatalog(before);
      say(false, (e as Error).message);
    }
  };

  const upload = async (files: FileList | null) => {
    const f = files?.[0];
    if (!f) return;
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append("files", await shrink(f));
      const r = await fetch("/api/admin/upload", { method: "POST", body: fd });
      const data = await r.json().catch(() => ({}));
      if (r.status === 401) {
        router.refresh();
        throw new Error("Session expirée, reconnectez-vous.");
      }
      if (!r.ok) throw new Error(data.error ?? "Envoi impossible.");
      set("image", (data.urls as string[])[0]);
    } catch (e) {
      say(false, (e as Error).message);
    }
    setUploading(false);
    if (fileRef.current) fileRef.current.value = "";
  };

  const toast = msg && (
    <div role="status" className={`fixed inset-x-4 top-4 z-[70] mx-auto max-w-md rounded-2xl border-[2.5px] border-ink px-4 py-3 text-center font-bold shadow-[4px_4px_0_#3E3560] ${msg.ok ? "bg-mint" : "bg-rose"}`}>
      {msg.text}
      {!msg.ok && <button type="button" className="ml-3 underline" onClick={() => setMsg(null)}>Fermer</button>}
    </div>
  );

  // ---------------- Éditeur ----------------
  if (draft) {
    const d = draft;
    const t = TITLES[d.kind];
    const isNew = d.id === null;
    return (
      <div className="pb-28">
        {toast}
        <button type="button" onClick={() => setDraft(null)} className="mb-3 min-h-[44px] font-bold underline underline-offset-4">← Retour à la liste</button>
        <h2 className="mb-6 text-3xl font-bold">{isNew ? `Nouvelle ${t.one}` : `Modifier la ${t.one}`}</h2>

        <form onSubmit={(e) => { e.preventDefault(); void save(d, true); }} className="space-y-6">
          <Section title="L’essentiel">
            <div>
              <Label htmlFor="bk-name" hint={d.kind === "sheet" ? "affiché sur la carte et dans le panier" : "affiché dans l’atelier et dans le panier"}>Nom</Label>
              <input id="bk-name" className="field" value={d.name} maxLength={60} required onChange={(e) => set("name", e.target.value)} placeholder={d.kind === "sheet" ? "Ex. Les formes géométriques" : "Ex. Licorne magique"} />
            </div>
            <div className="max-w-xs">
              <Label htmlFor="bk-price" hint="ajouté au prix du livret">Prix (€)</Label>
              <input id="bk-price" className="field" inputMode="decimal" required value={d.price} onChange={(e) => set("price", e.target.value)} placeholder="2" />
            </div>

            {d.kind === "custom" && (
              <>
                <div>
                  <Label htmlFor="bk-desc" hint="affichée sous le nom">Description</Label>
                  <textarea id="bk-desc" className="field min-h-[90px] !rounded-2xl" maxLength={200} value={d.desc} onChange={(e) => set("desc", e.target.value)} placeholder="Dessinée pour l’occasion : dites-nous le thème." />
                </div>
                <Check checked={d.askTheme} onChange={(v) => set("askTheme", v)} title="Demander un thème au client" hint="Un champ « Quel thème ? » apparaît quand le client choisit cette couverture. Son texte est ajouté à la commande." />
              </>
            )}

            {d.kind === "sheet" && (
              <div>
                <Label htmlFor="bk-cat" hint="écrivez-en une nouvelle pour la créer">Catégorie</Label>
                <input id="bk-cat" list="bk-cats" className="field" required value={d.category} maxLength={30} onChange={(e) => set("category", e.target.value)} placeholder="Chiffres, Animaux, Mes vacances…" />
                <datalist id="bk-cats">{[...new Set([...DEFAULT_CATEGORIES, ...categories])].map((c) => <option key={c} value={c} />)}</datalist>
                <p className="mt-1 text-sm text-ink-soft">Les catégories deviennent les filtres de l’atelier. Sans page, une catégorie disparaît toute seule.</p>
              </div>
            )}

            {d.kind !== "custom" && (
              <fieldset>
                <legend className="mb-2 font-bold">Pour qui ? <span className="text-sm font-normal text-ink-soft">(sert à proposer d’abord ce qui correspond)</span></legend>
                <div className="flex flex-wrap gap-2">
                  {GENDERS.map((g) => <button key={g.key} type="button" className="chip" aria-pressed={d.gender === g.key} onClick={() => set("gender", g.key)}>{g.label}</button>)}
                </div>
              </fieldset>
            )}
          </Section>

          <Section title="Image" hint={d.kind === "sheet" ? "Format portrait 3:4 conseillé. La page s’affiche entière (rien n’est coupé)." : "Format portrait 3:4 conseillé : l’image remplit toute la couverture. Les grandes images sont réduites automatiquement."}>
            <div className="grid items-start gap-5 sm:grid-cols-[180px_1fr]">
              <div className="sticker w-44 overflow-hidden rounded-3xl bg-white"><Preview d={d} /></div>
              <div className="space-y-4">
                <div className="flex flex-wrap items-center gap-3">
                  <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp,image/gif,image/avif" className="sr-only" id="bk-file" onChange={(e) => void upload(e.target.files)} />
                  <label htmlFor="bk-file" className={`btn btn-soft !min-h-[48px] cursor-pointer ${uploading ? "pointer-events-none opacity-60" : ""}`}>{uploading ? "Envoi…" : d.image ? "Remplacer l’image" : "+ Ajouter une image"}</label>
                  {d.image && <button type="button" className="min-h-[44px] font-bold text-red-700 underline underline-offset-4" onClick={() => set("image", "")}>Retirer l’image</button>}
                </div>
                {!d.image && <p className="text-sm text-ink-soft">Sans image, un dessin de remplacement est affiché.</p>}

                {d.kind === "cover" && (
                  <fieldset>
                    <legend className="mb-2 font-bold">Prénom sur la couverture <span className="text-sm font-normal text-ink-soft">(« Livret de … »)</span></legend>
                    <div className="flex flex-wrap gap-2">
                      {NAME_POS.map((p) => <button key={p.key} type="button" className="chip" aria-pressed={d.namePos === p.key} onClick={() => set("namePos", p.key)}>{p.label}</button>)}
                    </div>
                    <p className="mt-1 text-sm text-ink-soft">Choisissez « Pas de prénom » si le prénom est déjà dessiné dans l’image.</p>
                  </fieldset>
                )}

                {d.kind === "sheet" && (
                  <>
                    <Check checked={d.personalized} onChange={(v) => { set("personalized", v); if (v && d.namePos === "none") set("namePos", "bottom"); }} title="Afficher le prénom de l’enfant" hint="Le prénom saisi par le client s’écrit sur la page." />
                    {d.personalized && (
                      <fieldset>
                        <legend className="mb-2 font-bold">Où écrire le prénom ?</legend>
                        <div className="flex flex-wrap gap-2">
                          {NAME_POS.filter((p) => p.key !== "none").map((p) => <button key={p.key} type="button" className="chip" aria-pressed={d.namePos === p.key} onClick={() => set("namePos", p.key)}>{p.label}</button>)}
                        </div>
                      </fieldset>
                    )}
                  </>
                )}
              </div>
            </div>
          </Section>

          {!d.image && (
            <Section title="Dessin de remplacement" hint="Utilisé tant qu’il n’y a pas d’image.">
              {d.kind === "sheet" ? (
                <div className="flex flex-wrap gap-2" role="group" aria-label="Forme">
                  {SHAPE_ORDER.map((s) => <button key={s} type="button" className="chip" aria-pressed={d.shape === s} onClick={() => set("shape", s)}>{s}</button>)}
                </div>
              ) : (
                <div className="flex flex-wrap gap-2" role="group" aria-label="Thème">
                  {THEMES.map((th) => <button key={th.key} type="button" className="chip" aria-pressed={d.theme === th.key} onClick={() => set("theme", th.key)}>{th.label}</button>)}
                </div>
              )}
            </Section>
          )}

          <Section title="Visibilité">
            <Check checked={d.published} onChange={(v) => set("published", v)} title="Visible dans l’atelier" hint="Décochez pour la masquer sans la supprimer. Un livret déjà dans un panier qui la contient devra être recomposé." />
          </Section>

          {!isNew && (
            <button type="button" className="min-h-[44px] font-bold text-red-700 underline underline-offset-4" onClick={() => remove(d.kind, d.id!, d.name)}>Supprimer cette {t.one}</button>
          )}

          <div className="fixed inset-x-0 bottom-0 z-40 flex gap-3 border-t-[3px] border-ink bg-white px-4 pt-3" style={{ paddingBottom: "max(0.75rem, env(safe-area-inset-bottom))" }}>
            <button type="button" className="btn btn-soft !min-h-[48px] !px-5" onClick={() => setDraft(null)}>Annuler</button>
            <button type="submit" className="btn btn-mint !min-h-[48px] flex-1" aria-busy={busy} disabled={busy || uploading}>{busy ? "Enregistrement…" : "Enregistrer"}</button>
          </div>
        </form>
      </div>
    );
  }

  // ---------------- Liste ----------------
  const needle = q.trim().toLowerCase();
  const rows: Row[] =
    kind === "cover"
      ? catalog.covers.map((c) => ({
          id: c.id, name: c.name, sub: GENDERS.find((g) => g.key === c.gender)?.label ?? "", price: c.price, published: c.published,
          thumb: <CoverArt image={c.image} theme={c.theme} namePos="none" name="" showName={false} />, edit: () => setDraft(fromCover(c)), draft: () => fromCover(c),
        }))
      : kind === "custom"
        ? catalog.customCovers.map((c) => ({
            id: c.id, name: c.name, sub: c.askTheme ? "Demande un thème" : "Sur mesure", price: c.price, published: c.published,
            thumb: <CoverArt image={c.image} theme={c.theme} namePos="none" name="" showName={false} />, edit: () => setDraft(fromCustom(c)), draft: () => fromCustom(c),
          }))
        : catalog.sheets
            .filter((s) => (!cat || s.category === cat) && (!needle || `${s.name} ${s.category}`.toLowerCase().includes(needle)))
            .map((s) => ({
              id: s.id, name: s.name, sub: `${s.category} · ${GENDERS.find((g) => g.key === s.gender)?.label ?? ""}`, price: s.price, published: s.published,
              thumb: <SheetArt sheet={s} name="" showName={false} />, edit: () => setDraft(fromSheet(s)), draft: () => fromSheet(s),
            }));
  const shownIds = rows.map((r) => r.id);
  const total = idsOf(catalog, kind).length;
  const t = TITLES[kind];

  return (
    <div>
      {toast}
      <div className="no-scrollbar -mx-4 mb-4 flex gap-2 overflow-x-auto px-4 py-1" role="tablist" aria-label="Partie du livret">
        {(["cover", "custom", "sheet"] as BookletKind[]).map((k) => (
          <button key={k} type="button" role="tab" aria-selected={kind === k} className="chip shrink-0 whitespace-nowrap" aria-pressed={kind === k} onClick={() => { setKind(k); setQ(""); setCat(null); }}>
            {TITLES[k].tab} ({idsOf(catalog, k).length})
          </button>
        ))}
      </div>

      <p className="sticker mb-4 rounded-2xl bg-butter p-4 text-[0.95rem]">{t.hint} Les suppléments (prêt à l’emploi, emballage cadeau) et la dernière page du livret se règlent dans l’onglet <b>Réglages</b>.</p>

      <div className="sticker blob-c mb-6 space-y-3 bg-white p-4">
        <div className="flex flex-wrap gap-3">
          {kind === "sheet" && <input type="search" className="field min-w-0 flex-1 basis-48" placeholder="Rechercher une page" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Rechercher" />}
          <button type="button" className="btn btn-mint !min-h-[48px]" onClick={() => setDraft({ ...blank(kind), category: kind === "sheet" ? cat ?? "" : "" })}>{t.add}</button>
        </div>
        {kind === "sheet" && categories.length > 0 && (
          <div className="no-scrollbar flex gap-2 overflow-x-auto py-1" role="group" aria-label="Catégorie">
            <button type="button" className="chip shrink-0" aria-pressed={cat === null} onClick={() => setCat(null)}>Toutes ({catalog.sheets.length})</button>
            {categories.map((c) => (
              <button key={c} type="button" className="chip shrink-0 whitespace-nowrap" aria-pressed={cat === c} onClick={() => setCat(cat === c ? null : c)}>{c} ({catalog.sheets.filter((s) => s.category === c).length})</button>
            ))}
          </div>
        )}
      </div>

      {rows.length === 0 ? (
        <p className="py-10 text-center text-ink-soft">{total === 0 ? `Aucune ${t.one} pour l’instant : ajoutez la première.` : "Aucun résultat."}</p>
      ) : (
        <ul className="space-y-3">
          {rows.map((r, i) => (
            <li key={r.id} className={`sticker rounded-3xl bg-white p-3 ${r.published ? "" : "opacity-60"}`}>
              <button type="button" onClick={r.edit} className="flex w-full min-w-0 items-center gap-3 text-left" aria-label={`Modifier ${r.name}`}>
                <span className="block w-14 shrink-0 overflow-hidden rounded-xl border-2 border-ink sm:w-16">{r.thumb}</span>
                <span className="min-w-0">
                  <span className="line-clamp-2 block font-display text-lg font-bold leading-tight">{r.name}</span>
                  <span className="block text-sm text-ink-soft">{r.sub}</span>
                  <span className="mt-0.5 flex flex-wrap items-center gap-1.5">
                    <span className="font-bold">{euro(r.price)}</span>
                    {!r.published && <span className="rounded-full bg-lavender px-2 text-xs font-bold">Masqué</span>}
                  </span>
                </span>
              </button>
              <div className="mt-2 flex flex-wrap items-center gap-2 border-t-2 border-ink/10 pt-2">
                <button type="button" className="h-10 w-10 rounded-full border-2 border-ink bg-white font-bold disabled:opacity-30" disabled={i === 0} onClick={() => void move(kind, shownIds, r.id, -1)} aria-label={`Monter ${r.name}`}>↑</button>
                <button type="button" className="h-10 w-10 rounded-full border-2 border-ink bg-white font-bold disabled:opacity-30" disabled={i === rows.length - 1} onClick={() => void move(kind, shownIds, r.id, 1)} aria-label={`Descendre ${r.name}`}>↓</button>
                <span className="flex-1" />
                <button type="button" className="min-h-[40px] rounded-full border-2 border-ink px-3 text-sm font-bold" onClick={() => void save({ ...r.draft(), published: !r.published }, false)}>{r.published ? "Masquer" : "Afficher"}</button>
                <button type="button" className="min-h-[40px] rounded-full border-2 border-ink bg-ink px-3 text-sm font-bold text-white" onClick={r.edit}>Modifier</button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

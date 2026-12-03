"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import ProductCard from "./ProductCard";
import { AGE_BANDS, AGE_LABEL, agesOf, topicsOf, type AgeBand, type Item } from "@/lib/catalog";

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center gap-3">
      <p className="w-14 shrink-0 text-sm font-bold text-ink-soft">{label}</p>
      <div className="no-scrollbar -mx-1 flex min-w-0 gap-2 overflow-x-auto px-1 py-1.5 md:flex-wrap" role="group" aria-label={label}>{children}</div>
    </div>
  );
}

export type Section = { handle: string; title: string; intro: string; items: Item[] };

/** Une section de la boutique : titre, intro, lien « Voir tout », puis les produits (sous-titres par type s'il y en a). */
function SectionBlock({ s }: { s: Section }) {
  if (s.items.length === 0) return null;
  const ungrouped = s.items.filter((i) => !i.group);
  const groups = [...new Set(s.items.map((i) => i.group).filter(Boolean))] as string[];
  const grid = (list: Item[]) => (
    <ul className="grid grid-cols-2 gap-x-3 gap-y-8 md:gap-x-6 md:gap-y-10 lg:grid-cols-4">
      {list.map((p) => <li key={p.slug}><ProductCard p={p} /></li>)}
    </ul>
  );
  return (
    <section id={`section-${s.handle}`} aria-labelledby={`titre-${s.handle}`} className="scroll-mt-24 [&:not(:first-of-type)]:mt-14 md:[&:not(:first-of-type)]:mt-20">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 id={`titre-${s.handle}`} className="text-3xl font-bold md:text-4xl">{s.title}</h2>
          <p className="mt-1 max-w-xl text-ink-soft">{s.intro}</p>
        </div>
        <Link href={`/collections/${s.handle}`} className="btn btn-soft">Voir tout</Link>
      </div>
      {ungrouped.length > 0 && grid(ungrouped)}
      {groups.map((g) => (
        <div key={g} className={ungrouped.length > 0 || g !== groups[0] ? "mt-10" : ""}>
          <h3 className="mb-4 text-xl font-bold">{g}</h3>
          {grid(s.items.filter((i) => i.group === g))}
        </div>
      ))}
    </section>
  );
}

export default function CollectionView({ items, sections }: { items: Item[]; sections?: Section[] }) {
  const groups = useMemo(() => [...new Set(items.map((i) => i.group).filter(Boolean))] as string[], [items]);
  const topics = useMemo(() => [...new Set(items.flatMap(topicsOf))].sort((a, b) => a.localeCompare(b, "fr")), [items]);
  const [age, setAge] = useState<AgeBand | null>(null);
  const [topic, setTopic] = useState<string | null>(null);
  const [group, setGroup] = useState<string | null>(null);
  const [q, setQ] = useState("");
  const [sort, setSort] = useState("vedette");
  const [filtersOpen, setFiltersOpen] = useState(false); // mobile : les rangées de filtres se déplient à la demande

  const shown = useMemo(() => {
    const needle = q.trim().toLowerCase();
    const list = items.filter(
      (i) =>
        (!age || agesOf(i).includes(age)) &&
        (!topic || topicsOf(i).includes(topic)) &&
        (!group || i.group === group) &&
        (!needle || `${i.name} ${i.blurb}`.toLowerCase().includes(needle)),
    );
    if (sort === "croissant") return [...list].sort((a, b) => a.from - b.from);
    if (sort === "decroissant") return [...list].sort((a, b) => b.from - a.from);
    return list;
  }, [items, age, topic, group, q, sort]);

  const active = [age, topic, group, q.trim()].filter(Boolean).length;
  const reset = () => { setAge(null); setTopic(null); setGroup(null); setQ(""); setSort("vedette"); };
  // « Toute la boutique » sans filtre ni tri : découpée en sections. Dès qu'on filtre, cherche ou trie : une seule liste de résultats.
  const showSections = !!sections && active === 0 && sort === "vedette";

  return (
    <div>
      <div className="sticker blob-c mb-8 bg-white p-4 md:p-5">
        <div className="flex flex-wrap items-center gap-2 md:gap-3">
          <label className="sr-only" htmlFor="q">Rechercher</label>
          <input id="q" type="search" enterKeyHint="search" className="field order-1 min-w-0 flex-1 basis-full sm:basis-auto md:!w-56 md:flex-none" placeholder="Rechercher" value={q} onChange={(e) => setQ(e.target.value)} />
          <button type="button" className="chip order-2 shrink-0 border-2 border-ink md:hidden" aria-expanded={filtersOpen} aria-controls="filtres" onClick={() => setFiltersOpen((v) => !v)}>
            Filtres{active > 0 ? ` (${active})` : ""} {filtersOpen ? "▴" : "▾"}
          </button>
          <label className="sr-only" htmlFor="sort">Trier</label>
          <select id="sort" className="field order-3 min-w-0 flex-1 !w-auto sm:flex-none" value={sort} onChange={(e) => setSort(e.target.value)}>
            <option value="vedette">En vedette</option>
            <option value="croissant">Prix croissant</option>
            <option value="decroissant">Prix décroissant</option>
          </select>
          <p className="order-4 ml-auto font-semibold" aria-live="polite">{shown.length} produit{shown.length > 1 ? "s" : ""}</p>
        </div>

        <div id="filtres" className={`mt-3 space-y-2 ${filtersOpen ? "block" : "hidden md:block"}`}>
          <Row label="Âge">
            <button className="chip shrink-0" aria-pressed={age === null} onClick={() => setAge(null)}>Tous</button>
            {AGE_BANDS.map((a) => <button key={a} className="chip shrink-0 whitespace-nowrap" aria-pressed={age === a} onClick={() => setAge(age === a ? null : a)}>{AGE_LABEL[a]}</button>)}
          </Row>
          {topics.length > 0 && (
            <Row label="Thème">
              <button className="chip shrink-0" aria-pressed={topic === null} onClick={() => setTopic(null)}>Tous</button>
              {topics.map((t) => <button key={t} className="chip shrink-0 whitespace-nowrap" aria-pressed={topic === t} onClick={() => setTopic(topic === t ? null : t)}>{t}</button>)}
            </Row>
          )}
          {groups.length > 0 && (
            <Row label="Type">
              <button className="chip shrink-0" aria-pressed={group === null} onClick={() => setGroup(null)}>Tous</button>
              {groups.map((g) => <button key={g} className="chip shrink-0 whitespace-nowrap" aria-pressed={group === g} onClick={() => setGroup(group === g ? null : g)}>{g}</button>)}
            </Row>
          )}
        </div>
        {(active > 0 || sort !== "vedette") && <button className="mt-2 min-h-[44px] px-2 text-sm underline underline-offset-4" onClick={reset}>Effacer les filtres</button>}
      </div>

      {showSections ? (
        sections!.map((sec) => <SectionBlock key={sec.handle} s={sec} />)
      ) : (
        <ul className="grid grid-cols-2 gap-x-3 gap-y-8 md:gap-x-6 md:gap-y-10 lg:grid-cols-4">
          {shown.map((p) => (
            <li key={p.slug} className="fade-in">
              <ProductCard p={p} />
            </li>
          ))}
        </ul>
      )}
      {!showSections && shown.length === 0 && (
        <div className="mt-6 text-center">
          <p className="text-lg">Rien ne correspond à ces filtres.</p>
          <button className="btn mt-4" onClick={reset}>Tout afficher</button>
        </div>
      )}
    </div>
  );
}

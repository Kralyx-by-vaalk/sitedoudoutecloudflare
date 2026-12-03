"use client";

import { useRouter } from "next/navigation";
import { useMemo, useRef, useState } from "react";
import ProductArt from "@/components/ProductArt";
import BookletAdmin from "./BookletAdmin";
import AdminShell, { type Tab } from "./AdminShell";
import CustomersAdmin from "./CustomersAdmin";
import Dashboard from "./Dashboard";
import OrdersAdmin from "./OrdersAdmin";
import { useOrders } from "./useOrders";
import SettingsAdmin from "./SettingsAdmin";
import StripeAdmin from "./StripeAdmin";
import RequestsAdmin from "./RequestsAdmin";
import EmailsAdmin from "./EmailsAdmin";
import { useRequests } from "./useRequests";
import { shrink } from "./shrink";
import { Check, Label, Section } from "./ui";
import ShippingAdmin from "./ShippingAdmin";
import type { BookletCatalog } from "@/lib/booklet";
import type { ShopSettings } from "@/lib/settings";
import type { ShippingConfig } from "@/lib/shipping";
import { AGE_BANDS, AGE_LABEL, COLLECTION_LABEL, euro, hasFormat, isPerso, mainImage, topicsOf, type AgeBand, type Collection, type Item } from "@/lib/catalog";
import { SHAPE_ORDER, TINT_HEX, type Shape, type Tint } from "@/lib/themes";
import { slugify } from "@/lib/validate";

type Draft = {
  originalSlug: string | null;
  custom: boolean;
  name: string;
  slug: string;
  slugTouched: boolean;
  blurb: string;
  description: string;
  from: string;
  oldPrice: string;
  weight: string;
  collection: Collection;
  group: string;
  ages: AgeBand[];
  topics: string;
  images: string[];
  tint: Tint;
  shape: Shape;
  published: boolean;
  featured: boolean;
  perso: boolean;
  format: boolean;
};

const EMPTY: Draft = {
  originalSlug: null, custom: false, name: "", slug: "", slugTouched: false, blurb: "", description: "", from: "", oldPrice: "", weight: "",
  collection: "jeux", group: "", ages: [], topics: "", images: [], tint: "sky", shape: "star",
  published: true, featured: false, perso: false, format: false,
};

const fromItem = (p: Item): Draft => ({
  originalSlug: p.slug, custom: !!p.custom, name: p.name, slug: p.slug, slugTouched: true, blurb: p.blurb, description: p.description ?? "",
  from: String(p.from).replace(".", ","), oldPrice: p.oldPrice ? String(p.oldPrice).replace(".", ",") : "", weight: p.weight ? String(p.weight) : "", collection: p.collection, group: p.group ?? "",
  ages: [...(p.ages ?? [])], topics: topicsOf(p).join(", "), images: p.images?.length ? [...p.images] : p.image ? [p.image] : [],
  tint: p.tint, shape: p.shape, published: p.published !== false, featured: !!p.featured, perso: isPerso(p), format: hasFormat(p),
});

const payload = (d: Draft) => ({
  name: d.name, slug: d.slug || slugify(d.name), blurb: d.blurb, description: d.description, from: d.from, oldPrice: d.oldPrice, weight: d.weight,
  collection: d.collection, group: d.group, ages: d.ages, topics: d.topics.split(",").map((t) => t.trim()).filter(Boolean),
  images: d.images, tint: d.tint, shape: d.shape, published: d.published, featured: d.featured, perso: d.perso, format: d.format,
});

export default function AdminApp({ initial, shipping, settings, booklet }: { initial: Item[]; shipping: ShippingConfig; settings: ShopSettings; booklet: BookletCatalog }) {
  const router = useRouter();
  const [items, setItems] = useState<Item[]>(initial);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [q, setQ] = useState("");
  const [col, setCol] = useState<Collection | "all">("all");
  const [tab, setTabRaw] = useState<Tab>("accueil");
  const [seen, setSeen] = useState<Tab[]>([]);
  const setTab = (t: Tab) => { setTabRaw(t); setSeen((s) => (s.includes(t) ? s : [...s, t])); };
  const store = useOrders();
  const reqStore = useRequests();
  const newRequests = useMemo(() => reqStore.requests?.filter((r) => r.status === "new").length ?? 0, [reqStore.requests]);
  const newOrders = useMemo(() => store.orders?.filter((o) => o.status === "paid" && o.source !== "simulation").length ?? 0, [store.orders]);
  // Raccourcis (tableau de bord, fiche client) : ouvrir Commandes sur un filtre ou une commande précise.
  const [ordersFocus, setOrdersFocus] = useState<{ filter?: "new" | "preparing" | "shipped" | "all"; open?: string; n: number }>({ n: 0 });
  const goOrders = (filter?: "new" | "preparing" | "shipped" | "all", open?: string) => { setOrdersFocus((f) => ({ filter, open, n: f.n + 1 })); setTab("commandes"); window.scrollTo({ top: 0 }); };
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [urlInput, setUrlInput] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);

  const groups = useMemo(() => [...new Set(items.map((i) => i.group).filter(Boolean))] as string[], [items]);
  const allTopics = useMemo(() => [...new Set(items.flatMap(topicsOf))].sort((a, b) => a.localeCompare(b, "fr")), [items]);
  const shown = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return items.filter((i) => (col === "all" || i.collection === col) && (!needle || `${i.name} ${i.blurb} ${i.slug}`.toLowerCase().includes(needle)));
  }, [items, q, col]);

  const say = (ok: boolean, text: string) => {
    setMsg({ ok, text });
    if (ok) setTimeout(() => setMsg((m) => (m?.text === text ? null : m)), 3500);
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
    return data;
  };

  const save = async (d: Draft, close: boolean) => {
    setBusy(true);
    try {
      const data = await call("/api/admin/products", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ product: payload(d), originalSlug: d.originalSlug }) });
      setItems(data.items);
      say(true, "Enregistré ✓");
      if (close) setDraft(null);
      else setDraft((cur) => (cur ? { ...cur, originalSlug: payload(d).slug, slug: payload(d).slug, slugTouched: true } : cur));
    } catch (e) {
      say(false, (e as Error).message);
    }
    setBusy(false);
  };

  const remove = async (p: Item) => {
    if (!window.confirm(`Supprimer « ${p.name} » définitivement ?`)) return;
    try {
      const data = await call(`/api/admin/products?slug=${encodeURIComponent(p.slug)}`, { method: "DELETE" });
      setItems(data.items);
      setDraft(null);
      say(true, "Article supprimé.");
    } catch (e) {
      say(false, (e as Error).message);
    }
  };

  const toggle = (p: Item, key: "published" | "featured") => {
    const d = fromItem(p);
    d[key] = key === "published" ? p.published === false : !p.featured;
    void save(d, false).then(() => setDraft(null));
  };

  const upload = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setUploading(true);
    try {
      const fd = new FormData();
      for (const f of Array.from(files)) fd.append("files", await shrink(f));
      const data = await call("/api/admin/upload", { method: "POST", body: fd });
      setDraft((d) => (d ? { ...d, images: [...d.images, ...(data.urls as string[])].slice(0, 8) } : d));
    } catch (e) {
      say(false, (e as Error).message);
    }
    setUploading(false);
    if (fileRef.current) fileRef.current.value = "";
  };

  const addUrl = () => {
    const u = urlInput.trim();
    if (!u) return;
    if (!/^https:\/\//.test(u) && !(u.startsWith("/") && !u.startsWith("//"))) return say(false, "Collez un lien https://… ou un chemin comme /produits/photo.jpg");
    setDraft((d) => (d ? { ...d, images: [...d.images, u].slice(0, 8) } : d));
    setUrlInput("");
  };

  const moveImg = (i: number, dir: -1 | 1) =>
    setDraft((d) => {
      if (!d) return d;
      const imgs = [...d.images];
      const j = i + dir;
      if (j < 0 || j >= imgs.length) return d;
      [imgs[i], imgs[j]] = [imgs[j], imgs[i]];
      return { ...d, images: imgs };
    });

  const logout = async () => {
    await fetch("/api/admin/logout", { method: "POST" });
    router.refresh();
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
    const isNew = d.originalSlug === null;
    const shownSlug = d.slugTouched ? d.slug : slugify(d.name);
    return (
      <div className="mx-auto max-w-3xl px-4 pb-32 pt-6">
        {toast}
        <button type="button" onClick={() => setDraft(null)} className="mb-3 min-h-[44px] font-bold underline underline-offset-4">← Retour à la liste</button>
        <h1 className="mb-6 text-3xl font-bold md:text-4xl">{isNew ? "Nouvel article" : "Modifier l’article"}</h1>
        {d.custom && <p className="sticker mb-6 rounded-2xl bg-butter p-4">Cet article ouvre le configurateur de livret : son prix réel est calculé dans l’atelier (couverture + pages). Ici, vous réglez surtout son nom, sa description et sa visibilité. Son poids est celui d’un livret standard, utilisé pour la livraison.</p>}

        <form onSubmit={(e) => { e.preventDefault(); void save({ ...d, slug: shownSlug }, true); }} className="space-y-6">
          <Section title="L’essentiel">
            <div>
              <Label htmlFor="name">Nom de l’article</Label>
              <input id="name" className="field" value={d.name} maxLength={120} required onChange={(e) => set("name", e.target.value)} placeholder="Ex. Le loto des couleurs" />
            </div>
            <div>
              <Label htmlFor="blurb" hint="affichée sous la photo dans la boutique">Description courte</Label>
              <input id="blurb" className="field" value={d.blurb} maxLength={300} onChange={(e) => set("blurb", e.target.value)} placeholder="Une phrase qui donne envie" />
            </div>
            <div>
              <Label htmlFor="desc" hint="page de l’article : contenu, dimensions, nombre de pièces…">Description complète</Label>
              <textarea id="desc" className="field min-h-[160px] !rounded-2xl" value={d.description} maxLength={5000} onChange={(e) => set("description", e.target.value)} placeholder={"Contenu : …\nDimensions : …\nÂge conseillé : …"} />
            </div>
            <div>
              <Label htmlFor="slug" hint="l’adresse de la page">Adresse</Label>
              <input id="slug" className="field" value={shownSlug} maxLength={80} onChange={(e) => setDraft({ ...d, slug: slugify(e.target.value), slugTouched: true })} />
              <p className="mt-1 break-all text-sm text-ink-soft">/produit/{shownSlug || "…"}</p>
            </div>
          </Section>

          <Section title="Prix">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <Label htmlFor="from">Prix (€)</Label>
                <input id="from" className="field" inputMode="decimal" required value={d.from} onChange={(e) => set("from", e.target.value)} placeholder="14,50" />
              </div>
              <div>
                <Label htmlFor="old" hint="optionnel, affiché barré">Ancien prix (€)</Label>
                <input id="old" className="field" inputMode="decimal" value={d.oldPrice} onChange={(e) => set("oldPrice", e.target.value)} placeholder="18" />
              </div>
            </div>
          </Section>

          <Section title="Poids" hint="Sert à calculer les frais de livraison : le poids de tous les articles du panier est additionné, puis l’emballage est ajouté.">
            <div className="max-w-xs">
              <Label htmlFor="weight" hint="en grammes, un seul exemplaire">Poids (g)</Label>
              <input id="weight" className="field" inputMode="numeric" value={d.weight} onChange={(e) => set("weight", e.target.value)} placeholder="250" />
              <p className="mt-1 text-sm text-ink-soft">{d.weight.trim() === "" ? "Non renseigné : compte pour 0 g dans le calcul." : `≈ ${(Number(d.weight.replace(",", ".")) / 1000 || 0).toLocaleString("fr-FR")} kg`}</p>
            </div>
          </Section>

          <Section title="Photos" hint="La première est la photo principale. Jusqu’à 8 photos ; les grandes images sont réduites automatiquement.">
            {d.images.length > 0 && (
              <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                {d.images.map((src, i) => (
                  <li key={src + i} className="rounded-2xl border-[2.5px] border-ink bg-page p-2">
                    <div className="relative aspect-square overflow-hidden rounded-xl bg-white">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={src} alt="" className="absolute inset-0 h-full w-full object-cover" />
                      {i === 0 && <span className="absolute left-1 top-1 rounded-full border-2 border-ink bg-butter px-2 text-xs font-bold">Principale</span>}
                    </div>
                    <div className="mt-2 flex items-center justify-between gap-1">
                      <button type="button" className="h-10 w-10 rounded-full border-2 border-ink bg-white font-bold disabled:opacity-30" disabled={i === 0} onClick={() => moveImg(i, -1)} aria-label="Avancer">←</button>
                      <button type="button" className="min-h-[40px] flex-1 text-sm font-bold text-red-700 underline" onClick={() => set("images", d.images.filter((_, n) => n !== i))}>Retirer</button>
                      <button type="button" className="h-10 w-10 rounded-full border-2 border-ink bg-white font-bold disabled:opacity-30" disabled={i === d.images.length - 1} onClick={() => moveImg(i, 1)} aria-label="Reculer">→</button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
            <div className="flex flex-wrap items-center gap-3">
              <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp,image/gif,image/avif" multiple className="sr-only" id="files" onChange={(e) => void upload(e.target.files)} />
              <label htmlFor="files" className={`btn btn-soft !min-h-[48px] cursor-pointer ${uploading || d.images.length >= 8 ? "pointer-events-none opacity-60" : ""}`}>{uploading ? "Envoi…" : "+ Ajouter des photos"}</label>
            </div>
            <details>
              <summary className="min-h-[44px] cursor-pointer py-2 font-bold">Ou coller un lien d’image</summary>
              <div className="flex gap-2">
                <input className="field" value={urlInput} onChange={(e) => setUrlInput(e.target.value)} placeholder="https://…" inputMode="url" />
                <button type="button" className="btn btn-soft !min-h-[48px] !px-5" onClick={addUrl}>Ajouter</button>
              </div>
            </details>
          </Section>

          <Section title="Rangement">
            <div>
              <Label htmlFor="collection">Collection</Label>
              <select id="collection" className="field" value={d.collection} onChange={(e) => set("collection", e.target.value as Collection)}>
                {(Object.keys(COLLECTION_LABEL) as Collection[]).map((c) => <option key={c} value={c}>{COLLECTION_LABEL[c]}</option>)}
              </select>
            </div>
            <div>
              <Label htmlFor="group" hint="optionnel : ex. « Les lotos », crée un filtre « Type »">Sous-catégorie</Label>
              <input id="group" list="groups" className="field" value={d.group} maxLength={60} onChange={(e) => set("group", e.target.value)} />
              <datalist id="groups">{groups.map((g) => <option key={g} value={g} />)}</datalist>
            </div>
            <fieldset>
              <legend className="mb-2 font-bold">Âges conseillés <span className="text-sm font-normal text-ink-soft">(rien de coché = tous âges)</span></legend>
              <div className="flex flex-wrap gap-2">
                {AGE_BANDS.map((a) => (
                  <button key={a} type="button" className="chip" aria-pressed={d.ages.includes(a)} onClick={() => set("ages", d.ages.includes(a) ? d.ages.filter((x) => x !== a) : [...d.ages, a])}>{AGE_LABEL[a]}</button>
                ))}
              </div>
            </fieldset>
            <div>
              <Label htmlFor="topics" hint="séparés par des virgules">Thèmes</Label>
              <input id="topics" list="topics-list" className="field" value={d.topics} onChange={(e) => set("topics", e.target.value)} placeholder="Animaux, Couleurs" />
              <datalist id="topics-list">{allTopics.map((t) => <option key={t} value={t} />)}</datalist>
              {allTopics.length > 0 && <p className="mt-1 text-sm text-ink-soft">Déjà utilisés : {allTopics.join(", ")}</p>}
            </div>
          </Section>

          <Section title="Options">
            <Check checked={d.published} onChange={(v) => set("published", v)} title="Visible sur le site" hint="Décochez pour le masquer sans le supprimer." />
            <Check checked={d.featured} onChange={(v) => set("featured", v)} title="Mettre en avant" hint="Apparaît dans « Les chouchous » sur l’accueil." />
            <Check checked={d.perso} onChange={(v) => set("perso", v)} title="Personnalisable avec un prénom" hint="Le client saisit un prénom sur la page de l’article." />
            <Check checked={d.format} onChange={(v) => set("format", v)} title="Proposer « Prêt à l’emploi »" hint="Option payante (supplément défini dans lib/site.ts)." />
          </Section>

          <Section title="Sans photo" hint="Si aucune photo n’est ajoutée, une vignette illustrée s’affiche à la place.">
            <div className="grid items-center gap-4 sm:grid-cols-[160px_1fr]">
              <div className="sticker group w-40 overflow-hidden rounded-3xl"><ProductArt tint={d.tint} shape={d.shape} className="aspect-square" /></div>
              <div className="space-y-3">
                <div className="flex flex-wrap gap-2" role="group" aria-label="Couleur">
                  {(Object.keys(TINT_HEX) as Tint[]).map((t) => (
                    <button key={t} type="button" aria-label={t} aria-pressed={d.tint === t} onClick={() => set("tint", t)} className={`h-11 w-11 rounded-full border-[3px] ${d.tint === t ? "border-ink" : "border-transparent"}`} style={{ background: TINT_HEX[t] }} />
                  ))}
                </div>
                <div className="flex flex-wrap gap-2" role="group" aria-label="Forme">
                  {SHAPE_ORDER.map((s) => <button key={s} type="button" className="chip" aria-pressed={d.shape === s} onClick={() => set("shape", s)}>{s}</button>)}
                </div>
              </div>
            </div>
          </Section>

          {!isNew && !d.custom && (
            <button type="button" className="min-h-[44px] font-bold text-red-700 underline underline-offset-4" onClick={() => remove(items.find((p) => p.slug === d.originalSlug)!)}>Supprimer cet article</button>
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
  return (
    <AdminShell tab={tab} onTab={setTab} newOrders={newOrders} newRequests={newRequests} onLogout={logout}>
      {toast}

      {tab === "accueil" && <Dashboard orders={store.orders} err={store.err} onRetry={() => void store.load()} onGoOrders={goOrders} onGoClients={() => setTab("clients")} onGoStripe={() => setTab("stripe")} />}
      {tab === "commandes" && <OrdersAdmin key={ordersFocus.n} store={store} catalog={booklet} settings={settings} initialFilter={ordersFocus.filter} initialOpen={ordersFocus.open} />}
      {tab === "clients" && <CustomersAdmin orders={store.orders} say={say} onOpenOrder={(id) => goOrders("all", id)} />}

      {tab === "demandes" && <RequestsAdmin store={reqStore} onOpenOrder={(id) => goOrders("all", id)} say={say} />}
      {/* E-mails et Encaissements restent en mémoire une fois ouverts : on y revient sans rechargement. */}
      {seen.includes("emails") && <div hidden={tab !== "emails"}><EmailsAdmin say={say} /></div>}

      {seen.includes("stripe") && <div hidden={tab !== "stripe"}><StripeAdmin onOpenOrder={(id) => goOrders("all", id)} /></div>}

      {tab === "accueil" || tab === "commandes" || tab === "clients" || tab === "stripe" || tab === "demandes" || tab === "emails" ? null : tab === "reglages" ? (
        <SettingsAdmin initial={settings} />
      ) : tab === "livrets" ? (
        <BookletAdmin initial={booklet} />
      ) : tab === "livraison" ? (
        <ShippingAdmin initial={shipping} missingWeight={items.filter((i) => !i.weight).length} />
      ) : (
        <>
      <div className="sticker blob-c mb-6 space-y-3 bg-white p-4">
        <div className="flex flex-wrap gap-3">
          <input type="search" className="field min-w-0 flex-1 basis-48" placeholder="Rechercher un article" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Rechercher" />
          <button type="button" className="btn btn-mint !min-h-[48px]" onClick={() => setDraft({ ...EMPTY, collection: col === "all" ? "jeux" : col })}>+ Nouvel article</button>
        </div>
        <div className="no-scrollbar flex gap-2 overflow-x-auto py-1">
          <button type="button" className="chip shrink-0" aria-pressed={col === "all"} onClick={() => setCol("all")}>Tous ({items.length})</button>
          {(Object.keys(COLLECTION_LABEL) as Collection[]).map((c) => (
            <button key={c} type="button" className="chip shrink-0 whitespace-nowrap" aria-pressed={col === c} onClick={() => setCol(c)}>{COLLECTION_LABEL[c]} ({items.filter((i) => i.collection === c).length})</button>
          ))}
        </div>
      </div>

      {shown.length === 0 ? (
        <p className="py-10 text-center text-ink-soft">Aucun article.</p>
      ) : (
        <ul className="space-y-3">
          {shown.map((p) => {
            const img = mainImage(p);
            const hidden = p.published === false;
            return (
              <li key={p.slug} className={`sticker flex items-center gap-3 rounded-3xl bg-white p-3 ${hidden ? "opacity-60" : ""}`}>
                <button type="button" onClick={() => setDraft(fromItem(p))} className="flex min-w-0 flex-1 items-center gap-3 text-left" aria-label={`Modifier ${p.name}`}>
                  <span className="relative block h-16 w-16 shrink-0 overflow-hidden rounded-2xl border-2 border-ink sm:h-20 sm:w-20">
                    {img ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={img} alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover" />
                    ) : (
                      <ProductArt tint={p.tint} shape={p.shape} className="h-full w-full" />
                    )}
                  </span>
                  <span className="min-w-0">
                    <span className="line-clamp-2 block font-display text-lg font-bold leading-tight">{p.name}</span>
                    <span className="block text-sm text-ink-soft">{COLLECTION_LABEL[p.collection]}{p.group ? ` · ${p.group}` : ""}</span>
                    <span className="mt-0.5 flex flex-wrap items-center gap-1.5">
                      <span className="font-bold">{euro(p.from)}</span>
                      <span className="text-xs text-ink-soft">{p.weight ? `${p.weight.toLocaleString("fr-FR")} g` : "poids ?"}</span>
                      {hidden && <span className="rounded-full bg-lavender px-2 text-xs font-bold">Masqué</span>}
                      {p.featured && <span className="rounded-full bg-butter px-2 text-xs font-bold">★ Chouchou</span>}
                    </span>
                  </span>
                </button>
                <div className="flex shrink-0 flex-col gap-1 sm:flex-row">
                  <button type="button" className="min-h-[40px] rounded-full border-2 border-ink px-3 text-sm font-bold" onClick={() => toggle(p, "published")}>{hidden ? "Afficher" : "Masquer"}</button>
                  <button type="button" className="min-h-[40px] rounded-full border-2 border-ink bg-ink px-3 text-sm font-bold text-white" onClick={() => setDraft(fromItem(p))}>Modifier</button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
        </>
      )}
    </AdminShell>
  );
}

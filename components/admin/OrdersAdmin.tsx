"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import RefundDialog from "./RefundDialog";
import type { OrdersStore } from "./useOrders";
import { euro } from "@/lib/catalog";
import Spinner from "../Spinner";
import { BookletFiche, BookletPreview } from "./BookletOrderView";
import type { BookletCatalog } from "@/lib/booklet";
import { parseBooklet } from "@/lib/booklet-order";
import type { AdminOrder, OrderStatus } from "@/lib/orders";
import type { ShopSettings } from "@/lib/settings";

type Filter = "new" | "preparing" | "shipped" | "done" | "other" | "all";

const META: Record<string, { label: string; pill: string }> = {
  paid: { label: "Nouvelle", pill: "bg-rose-deep" },
  preparing: { label: "En préparation", pill: "bg-butter" },
  shipped: { label: "Expédiée", pill: "bg-sky" },
  delivered: { label: "Livrée", pill: "bg-mint" },
  cancelled: { label: "Annulée", pill: "bg-white" },
  refunded: { label: "Remboursée", pill: "bg-lavender" },
};
const NEXT: Partial<Record<OrderStatus, { to: OrderStatus; label: string; cls: string }>> = {
  paid: { to: "preparing", label: "Mettre en préparation", cls: "btn-mint" },
  preparing: { to: "shipped", label: "Marquer expédiée", cls: "" },
  shipped: { to: "delivered", label: "Marquer livrée", cls: "btn-soft" },
};
const FILTERS: { k: Filter; label: string; match: (s: OrderStatus) => boolean }[] = [
  { k: "new", label: "Nouvelles", match: (s) => s === "paid" },
  { k: "preparing", label: "En préparation", match: (s) => s === "preparing" },
  { k: "shipped", label: "Expédiées", match: (s) => s === "shipped" },
  { k: "done", label: "Livrées", match: (s) => s === "delivered" },
  { k: "other", label: "Annulées / remboursées", match: (s) => s === "cancelled" || s === "refunded" },
  { k: "all", label: "Toutes", match: () => true },
];

const ago = (iso: string) => {
  const m = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000));
  if (m < 1) return "à l'instant";
  if (m < 60) return `il y a ${m} min`;
  const h = Math.round(m / 60);
  if (h < 24) return `il y a ${h} h`;
  const d = Math.round(h / 24);
  return d < 8 ? `il y a ${d} j` : new Date(iso).toLocaleDateString("fr-FR", { day: "numeric", month: "short" });
};
const full = (iso: string | null) => (iso ? new Date(iso).toLocaleString("fr-FR", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : "");
/** « Livret de Elton · Petit pompier · 4 pages » pour un livret ; « 2 articles » sinon. */
const summary = (o: AdminOrder) => {
  const b = o.items.length === 1 ? parseBooklet(o.items[0].details) : null;
  if (b) return `Livret ${b.name ? `de ${b.name}` : "sans prénom"} · ${b.coverRaw} · ${b.pages.length} page${b.pages.length > 1 ? "s" : ""}${o.items[0].qty > 1 ? ` · ×${o.items[0].qty}` : ""}`;
  const n = count(o);
  return `${n} article${n > 1 ? "s" : ""}`;
};
const count = (o: AdminOrder) => o.items.reduce((n, i) => n + i.qty, 0);
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

function Pill({ status }: { status: OrderStatus }) {
  const m = META[status] ?? { label: status, pill: "bg-white" };
  return <span className={`inline-block whitespace-nowrap rounded-full border-2 border-ink px-3 py-0.5 text-sm font-bold ${m.pill}`}>{m.label}</span>;
}

/** Bon de préparation imprimable (un par commande, une page chacun). */
function printSlips(list: AdminOrder[]) {
  const w = window.open("", "_blank", "width=820,height=900");
  if (!w) return;
  const body = list
    .map(
      (o) => `<section><h1>${esc(o.number)}</h1><p class="m">${esc(full(o.paidAt ?? o.createdAt))} · ${esc(o.carrier || "Mondial Relay")}</p>
<h2>Client</h2><p>${esc(o.name)}<br>${esc(o.phone)}<br>${esc(o.email)}</p>
<h2>Point relais</h2><p>${o.relay ? `${esc(o.relay.name)}<br>${esc(o.relay.address)}<br>${esc(o.relay.zip)} ${esc(o.relay.city)}` : "—"}</p>
<h2>À préparer</h2><table>${o.items
        .map((i) => {
          const b = parseBooklet(i.details);
          if (!b) return `<tr><td class="q">${i.qty} ×</td><td><b>${esc(i.name)}</b>${i.details.map((d) => `<div class="d">${esc(d)}</div>`).join("")}</td></tr>`;
          return `<tr><td class="q">${i.qty} ×</td><td><b>${esc(i.name)}</b>
<div class="big">${b.name ? esc(b.name) : "Sans prénom"}</div>
<div class="d">${[b.gender, b.ready ? "Prêt à l'emploi" : "Standard", b.gift ? "Emballage cadeau" : ""].filter(Boolean).map(esc).join(" · ")}</div>
<div class="d"><b>Couverture :</b> ${esc(b.coverRaw)}</div>
<div class="d"><b>${b.pages.length} pages, dans cet ordre :</b></div><ol>${b.pages.map((p) => `<li>${esc(p)}</li>`).join("")}</ol>
${b.notes ? `<div class="note"><b>Précisions du client :</b> ${esc(b.notes)}</div>` : ""}</td></tr>`;
        })
        .join("")}</table>
${o.internalNote ? `<h2>Note</h2><p>${esc(o.internalNote)}</p>` : ""}</section>`,
    )
    .join("");
  w.document.write(`<!doctype html><meta charset="utf-8"><title>Bons de préparation</title><style>
body{font:15px/1.5 system-ui,sans-serif;color:#222;margin:0}section{padding:28px 36px;page-break-after:always}section:last-child{page-break-after:auto}
h1{margin:0;font-size:28px}h2{margin:18px 0 4px;font-size:13px;text-transform:uppercase;letter-spacing:.06em;color:#666}.m{color:#666;margin:2px 0 0}p{margin:0}
table{border-collapse:collapse;width:100%}td{padding:6px 8px;border-bottom:1px solid #ddd;vertical-align:top}.q{width:48px;font-weight:700;white-space:nowrap}.d{color:#555;font-size:13px;word-break:break-word}.big{font-size:26px;font-weight:700;margin:4px 0}ol{margin:4px 0 4px 20px;padding:0}li{margin:2px 0}.note{margin-top:8px;padding:8px 10px;border:2px solid #222;background:#fff3c4}
</style>${body}<script>onload=()=>print()</script>`);
  w.document.close();
}

export default function OrdersAdmin({ store, catalog, settings, initialFilter, initialOpen }: { store: OrdersStore; catalog: BookletCatalog; settings: ShopSettings; initialFilter?: Filter; initialOpen?: string }) {
  const router = useRouter();
  const { orders, setOrders, err, load, inflight } = store;
  const [filter, setFilter] = useState<Filter>(initialFilter ?? "new");
  const [q, setQ] = useState("");
  const [sel, setSel] = useState<Set<string>>(new Set());
  const [openId, setOpenId] = useState<string | null>(initialOpen ?? null);
  const [toast, setToast] = useState<{ text: string; undo?: () => void; loading?: boolean } | null>(null);
  // Commandes en cours d'envoi au serveur : « move » = changement de statut, « save » = enregistrement des infos.
  const [pending, setPending] = useState<Map<string, "move" | "save">>(new Map());
  const ordersRef = useRef<AdminOrder[] | null>(null);
  ordersRef.current = orders;
  const [refunding, setRefunding] = useState<AdminOrder | null>(null);
  const prevNew = useRef<number | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout>>(undefined);

  const say = useCallback((text: string, undo?: () => void, loading?: boolean) => {
    setToast({ text, undo, loading });
    clearTimeout(toastTimer.current);
    if (!loading) toastTimer.current = setTimeout(() => setToast(null), undo ? 7000 : 3500);
  }, []);

  const newCount = useMemo(() => orders?.filter((o) => o.status === "paid").length ?? 0, [orders]);
  useEffect(() => {
    if (!orders) return;
    if (prevNew.current !== null && newCount > prevNew.current) say(`🎉 ${newCount - prevNew.current} nouvelle${newCount - prevNew.current > 1 ? "s" : ""} commande${newCount - prevNew.current > 1 ? "s" : ""} !`);
    prevNew.current = newCount;
  }, [orders, newCount, say]);

  /** Envoie la modif. `optimistic` : l'écran change tout de suite, on revient en arrière si le serveur refuse. */
  const patch = async (ids: string[], body: Record<string, unknown>, okText?: string, undo?: () => void, opts?: { kind?: "move" | "save"; optimistic?: Partial<AdminOrder>; wait?: string }) => {
    const kind = opts?.kind ?? "save";
    const before = (ordersRef.current ?? []).filter((o) => ids.includes(o.id));
    inflight.current++;
    setPending((m) => new Map([...m, ...ids.map((id) => [id, kind] as const)]));
    if (opts?.optimistic) setOrders((cur) => cur?.map((o) => (ids.includes(o.id) ? { ...o, ...opts.optimistic } : o)) ?? cur);
    if (opts?.wait) say(opts.wait, undefined, true);
    try {
      const r = await fetch("/api/admin/orders", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ids, ...body }) });
      const d = await r.json().catch(() => ({}));
      if (r.status === 401) {
        router.refresh();
        throw new Error("Session expirée, reconnectez-vous.");
      }
      if (!r.ok) throw new Error(d.error ?? "Une erreur est survenue.");
      const by = new Map((d.orders as AdminOrder[]).map((o) => [o.id, o]));
      setOrders((cur) => cur?.map((o) => by.get(o.id) ?? o) ?? cur);
      if (okText) say(okText, undo);
      else setToast((t) => (t?.loading ? null : t));
      return true;
    } catch (e) {
      if (opts?.optimistic) {
        const old = new Map(before.map((o) => [o.id, o]));
        setOrders((cur) => cur?.map((o) => old.get(o.id) ?? o) ?? cur);
      }
      say(`⚠️ ${(e as Error).message || "Connexion impossible. Réessayez."}`);
      return false;
    } finally {
      inflight.current--;
      setPending((m) => { const n = new Map(m); ids.forEach((id) => n.delete(id)); return n; });
    }
  };

  /** Change le statut de plusieurs commandes, avec un bouton « Annuler » qui remet l'état précédent. */
  const move = async (list: AdminOrder[], to: OrderStatus) => {
    const before = list.map((o) => ({ id: o.id, status: o.status }));
    const label = META[to].label.toLowerCase();
    const what = list.length > 1 ? `${list.length} commandes → ${label}` : `${list[0].number} → ${label}`;
    setSel(new Set());
    await patch(list.map((o) => o.id), { status: to }, what, async () => {
      for (const s of new Set(before.map((b) => b.status))) {
        const ids = before.filter((b) => b.status === s).map((b) => b.id);
        await patch(ids, { status: s }, undefined, undefined, { kind: "move", optimistic: { status: s }, wait: "Annulation…" });
      }
      setToast(null);
    }, { kind: "move", optimistic: { status: to }, wait: `${what}…` });
  };

  const shown = useMemo(() => {
    const f = FILTERS.find((x) => x.k === filter)!;
    const needle = q.trim().toLowerCase();
    const list = (orders ?? []).filter((o) => f.match(o.status) && (!needle || `${o.number} ${o.name} ${o.email} ${o.phone} ${o.tracking} ${o.relay?.city ?? ""}`.toLowerCase().includes(needle)));
    // À traiter : les plus anciennes d'abord (premier arrivé, premier servi). Le reste : les plus récentes.
    return filter === "new" || filter === "preparing" ? [...list].reverse() : list;
  }, [orders, filter, q]);

  const open = orders?.find((o) => o.id === openId) ?? null;
  const picked = shown.filter((o) => sel.has(o.id));
  const pickedBusy = picked.some((o) => pending.has(o.id));
  const pickedNext = picked.length > 0 && picked.every((o) => o.status === picked[0].status) ? NEXT[picked[0].status] : undefined;
  const toggle = (id: string) => setSel((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; });

  if (!orders) {
    return err ? (
      <div className="sticker rounded-[28px] bg-white p-6 text-center"><p className="font-bold">{err}</p><button type="button" className="btn mt-4" onClick={() => void load()}>Réessayer</button></div>
    ) : (
      <p className="py-10 text-center text-ink-soft">Chargement des commandes…</p>
    );
  }

  return (
    <div className="pb-28">
      {/* Étapes : un clic = la liste correspondante */}
      <div className="no-scrollbar -mx-4 mb-4 flex gap-2 overflow-x-auto px-4 py-1">
        {FILTERS.map((f) => {
          const n = orders.filter((o) => f.match(o.status)).length;
          return (
            <button key={f.k} type="button" className="chip shrink-0 whitespace-nowrap" aria-pressed={filter === f.k} onClick={() => { setFilter(f.k); setSel(new Set()); }}>
              {f.label} <span className={f.k === "new" && n > 0 && filter !== "new" ? "ml-1 rounded-full bg-rose-deep px-2 text-ink" : "opacity-70"}>{n}</span>
            </button>
          );
        })}
      </div>

      <div className="mb-4 flex gap-3">
        <input type="search" className="field min-w-0 flex-1" placeholder="N° de commande, nom, e-mail, ville…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Rechercher une commande" />
        <button type="button" className="btn btn-soft !min-h-[48px] !px-4" onClick={() => void load()} aria-label="Actualiser" title="Actualiser">↻</button>
      </div>
      {err && <p className="mb-3 rounded-2xl border-2 border-ink bg-butter px-4 py-2 text-sm font-bold">⚠️ {err} (nouvelle tentative automatique)</p>}

      {shown.length === 0 ? (
        <div className="sticker blob-c bg-white p-8 text-center">
          <p className="text-xl font-bold">{q ? "Aucune commande trouvée" : filter === "new" ? "Rien de nouveau pour l'instant ✨" : "Aucune commande ici"}</p>
          <p className="mt-1 text-ink-soft">{filter === "new" && !q ? "Les nouvelles commandes apparaissent ici toutes seules." : "Essayez un autre filtre."}</p>
        </div>
      ) : (
        <ul className="space-y-3">
          {shown.map((o) => {
            const next = NEXT[o.status];
            return (
              <li key={o.id} className={`sticker rounded-[24px] bg-white p-4 transition-opacity ${sel.has(o.id) ? "ring-4 ring-rose-deep" : ""} ${pending.has(o.id) ? "opacity-70" : ""}`}>
                <div className="flex items-start gap-3">
                  <input type="checkbox" className="mt-1.5 h-6 w-6 shrink-0 accent-[#3E3560]" checked={sel.has(o.id)} onChange={() => toggle(o.id)} aria-label={`Sélectionner ${o.number}`} />
                  <button type="button" className="min-w-0 flex-1 text-left" onClick={() => setOpenId(o.id)}>
                    <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
                      <span className="font-display text-lg font-bold">{o.number}</span>
                      <Pill status={o.status} />
                      {o.source === "simulation" && <span className="rounded-full border-2 border-dashed border-ink/50 px-2 text-xs font-bold">TEST</span>}
                    </span>
                    <span className="mt-1 block truncate">{o.name || "Client"} · {o.relay?.city ?? "—"}</span>
                    <span className="block text-sm text-ink-soft">{summary(o)} · {euro(o.total)}{o.refunded > 0 && o.status !== "refunded" ? ` (remboursé ${euro(o.refunded)})` : ""} · {ago(o.paidAt ?? o.createdAt)}{o.tracking ? ` · suivi ${o.tracking}` : ""}</span>
                  </button>
                  {next && (
                    <button type="button" aria-busy={pending.has(o.id)} disabled={pending.has(o.id)} className={`btn ${next.cls} hidden !min-h-[48px] !px-4 !text-base sm:inline-flex`} onClick={() => void move([o], next.to)}>{pending.has(o.id) ? "Un instant…" : next.label}</button>
                  )}
                </div>
                {next && (
                  <button type="button" aria-busy={pending.has(o.id)} disabled={pending.has(o.id)} className={`btn ${next.cls} mt-3 w-full !min-h-[48px] !text-base sm:hidden`} onClick={() => void move([o], next.to)}>{pending.has(o.id) ? "Un instant…" : next.label}</button>
                )}
              </li>
            );
          })}
        </ul>
      )}

      {/* Barre d'actions groupées */}
      {picked.length > 0 && (
        <div className="fixed inset-x-0 bottom-0 z-40 border-t-[3px] border-ink bg-white px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
          <div className="mx-auto flex max-w-5xl flex-wrap items-center gap-3">
            <strong className="mr-auto">{picked.length} sélectionnée{picked.length > 1 ? "s" : ""}</strong>
            <button type="button" className="min-h-[44px] px-2 font-bold underline underline-offset-4" onClick={() => setSel(new Set(shown.map((o) => o.id)))}>Tout sélectionner</button>
            <button type="button" className="min-h-[44px] px-2 font-bold underline underline-offset-4" onClick={() => setSel(new Set())}>Vider</button>
            <button type="button" className="btn btn-soft !min-h-[48px] !text-base" onClick={() => printSlips(picked)}>🖨 Bons de préparation</button>
            {pickedNext && <button type="button" aria-busy={pickedBusy} disabled={pickedBusy} className={`btn ${pickedNext.cls} !min-h-[48px] !text-base`} onClick={() => void move(picked, pickedNext.to)}>{pickedBusy ? "Un instant…" : `${pickedNext.label} (${picked.length})`}</button>}
          </div>
        </div>
      )}

      {toast && (
        <div role="status" className="fixed inset-x-4 bottom-24 z-[60] mx-auto flex max-w-md items-center justify-between gap-4 rounded-2xl border-[3px] border-ink bg-ink px-4 py-3 font-bold text-white shadow-lg">
          <span className="flex items-center gap-2">{toast.loading && <Spinner />}{toast.text}</span>
          {toast.undo && <button type="button" className="shrink-0 underline underline-offset-4" onClick={toast.undo}>Annuler</button>}
        </div>
      )}

      {open && <Detail key={open.id} order={open} catalog={catalog} settings={settings} busy={pending.get(open.id) ?? null} onClose={() => setOpenId(null)} onMove={(to) => void move([open], to)} onSave={(b) => patch([open.id], b, "Enregistré ✓", undefined, { kind: "save" })} onRefund={() => setRefunding(open)} />}
      {refunding && <RefundDialog order={orders.find((x) => x.id === refunding.id) ?? refunding} onClose={() => setRefunding(null)} onDone={(o) => { setOrders((cur) => cur?.map((x) => (x.id === o.id ? o : x)) ?? cur); setRefunding(null); say(o.status === "refunded" ? `${o.number} remboursée ✓` : `Remboursement de ${euro(o.refunded)} enregistré ✓`); }} />}
    </div>
  );
}

function Detail({ order: o, catalog, settings, busy, onClose, onRefund, onMove, onSave }: { order: AdminOrder; catalog: BookletCatalog; settings: ShopSettings; busy: "move" | "save" | null; onClose: () => void; onRefund: () => void; onMove: (to: OrderStatus) => void; onSave: (b: Record<string, unknown>) => Promise<boolean | undefined> }) {
  const [tracking, setTracking] = useState(o.tracking);
  const [url, setUrl] = useState(o.trackingUrl);
  const [carrier, setCarrier] = useState(o.carrier);
  const [note, setNote] = useState(o.internalNote);
  const [previewOf, setPreviewOf] = useState<string[] | null>(null);
  const dirty = tracking !== o.tracking || url !== o.trackingUrl || carrier !== o.carrier || note !== o.internalNote;
  const next = NEXT[o.status];

  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", k);
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", k);
      document.body.style.overflow = "";
    };
  }, [onClose]);

  const timeline = [
    ["Payée", o.paidAt ?? o.createdAt],
    ["En préparation", o.preparingAt],
    ["Expédiée", o.shippedAt],
    ["Livrée", o.deliveredAt],
  ] as const;

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-ink/50 sm:items-stretch sm:justify-end" onClick={onClose}>
      <div role="dialog" aria-modal="true" aria-label={`Commande ${o.number}`} className="max-h-[92vh] w-full overflow-y-auto rounded-t-[28px] border-[3px] border-ink bg-page px-5 pb-0 pt-5 sm:max-h-none sm:max-w-xl sm:rounded-none sm:rounded-l-[28px]" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-2xl font-bold">{o.number}</h2>
            <p className="mt-1 flex flex-wrap items-center gap-2"><Pill status={o.status} /><span className="text-sm text-ink-soft">{full(o.paidAt ?? o.createdAt)}</span></p>
          </div>
          <button type="button" className="min-h-[44px] min-w-[44px] text-2xl font-bold" onClick={onClose} aria-label="Fermer">✕</button>
        </div>

        {next && <button type="button" aria-busy={busy === "move"} disabled={!!busy} className={`btn ${next.cls} mt-4 w-full`} onClick={() => onMove(next.to)}>{busy === "move" ? "Un instant…" : next.label}</button>}

        <div className="mt-5 space-y-4">
          <Block title="À préparer">
            <ul className="space-y-3">
              {o.items.map((i, n) => {
                const isBooklet = !!parseBooklet(i.details);
                return (
                  <li key={n} className={n > 0 ? "border-t-2 border-ink/15 pt-3" : ""}>
                    <div className="flex justify-between gap-3"><span className="font-bold">{i.qty} × {i.name}</span><span>{euro(i.unit * i.qty)}</span></div>
                    {isBooklet ? (
                      <BookletFiche details={i.details} catalog={catalog} onPreview={() => setPreviewOf(i.details)} />
                    ) : (
                      i.details.map((d, k) => <p key={k} className="break-words text-sm text-ink-soft">{d}</p>)
                    )}
                  </li>
                );
              })}
            </ul>
            <dl className="mt-3 space-y-0.5 border-t-2 border-ink/20 pt-3 text-sm">
              <div className="flex justify-between"><dt>Sous-total</dt><dd>{euro(o.subtotal)}</dd></div>
              <div className="flex justify-between"><dt>Livraison {o.carrier && `(${o.carrier})`}</dt><dd>{o.shipping === 0 ? "Offerte" : euro(o.shipping)}</dd></div>
              <div className="flex justify-between font-bold"><dt>Total payé</dt><dd>{euro(o.total)}</dd></div>
            </dl>
          </Block>

          <Block title="Client">
            <p className="font-bold">{o.name}</p>
            <p className="flex flex-wrap gap-x-4">
              {o.phone && <a className="min-h-[44px] py-2 underline underline-offset-4" href={`tel:${o.phone.replace(/\s/g, "")}`}>{o.phone}</a>}
              {o.email && <a className="min-h-[44px] break-all py-2 underline underline-offset-4" href={`mailto:${o.email}`}>{o.email}</a>}
            </p>
          </Block>

          <Block title="Point relais">
            {o.relay ? <p>{o.relay.name}<br />{o.relay.address}<br />{o.relay.zip} {o.relay.city}</p> : <p className="text-ink-soft">Non renseigné</p>}
          </Block>

          <Block title="Expédition" hint="Optionnel pour l'instant : le suivi automatique viendra plus tard.">
            <div className="grid gap-3 sm:grid-cols-2">
              <div><label className="mb-1 block text-sm font-bold" htmlFor="o-car">Transporteur</label><input id="o-car" className="field" value={carrier} onChange={(e) => setCarrier(e.target.value)} placeholder="Mondial Relay" /></div>
              <div><label className="mb-1 block text-sm font-bold" htmlFor="o-trk">N° de suivi</label><input id="o-trk" className="field" value={tracking} onChange={(e) => setTracking(e.target.value)} /></div>
            </div>
            <div className="mt-3"><label className="mb-1 block text-sm font-bold" htmlFor="o-url">Lien de suivi</label><input id="o-url" className="field" inputMode="url" value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://…" /></div>
            {o.trackingUrl && <a className="mt-2 inline-block min-h-[44px] py-2 font-bold underline underline-offset-4" href={o.trackingUrl} target="_blank" rel="noopener noreferrer">Ouvrir le suivi ↗</a>}
          </Block>

          <Block title="Note interne" hint="Visible uniquement par vous.">
            <textarea className="field min-h-[88px]" maxLength={1000} value={note} onChange={(e) => setNote(e.target.value)} />
          </Block>

          <PaymentBlock o={o} onRefund={onRefund} />

          <Block title="Historique">
            <ol className="space-y-1 text-sm">
              {timeline.map(([l, d]) => <li key={l} className={d ? "" : "text-ink-soft/60"}>{d ? "✓" : "○"} {l}{d ? ` · ${full(d)}` : ""}</li>)}
            </ol>
          </Block>
        </div>

        <div className="sticky bottom-0 z-10 -mx-5 mt-5 flex flex-wrap gap-3 border-t-[3px] border-ink bg-page px-5 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
          {(dirty || busy === "save") && <button type="button" aria-busy={busy === "save"} disabled={!!busy} className="btn btn-mint !min-h-[48px] !text-base" onClick={() => void onSave({ carrier, tracking, trackingUrl: url, internalNote: note })}>{busy === "save" ? "Enregistrement…" : "Enregistrer"}</button>}
          <button type="button" className="btn btn-soft !min-h-[48px] !text-base" onClick={() => printSlips([o])}>🖨 Bon de préparation</button>
          <select disabled={!!busy} className="field !w-auto !min-h-[48px]" value="" aria-label="Autre statut" onChange={(e) => {
            const to = e.target.value as OrderStatus;
            if (!to) return;
            if (to === "cancelled" && !window.confirm(`Annuler ${o.number} ? Attention : annuler ne rembourse pas le client. Pour le rembourser, utilisez le bouton « Rembourser ».`)) return;
            onMove(to);
          }}>
            <option value="">{o.status === "refunded" ? "Changer le statut…" : "Autre statut…"}</option>
            {(["paid", "preparing", "shipped", "delivered", "cancelled"] as const).filter((s) => s !== o.status).map((s) => <option key={s} value={s}>{META[s].label}</option>)}
          </select>
        </div>
      </div>
      {previewOf && <BookletPreview details={previewOf} catalog={catalog} settings={settings} onClose={() => setPreviewOf(null)} />}
    </div>
  );
}

function Block({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) {
  return (
    <section className="sticker rounded-[22px] bg-white p-4">
      <h3 className="text-lg font-bold">{title}</h3>
      {hint && <p className="text-sm text-ink-soft">{hint}</p>}
      <div className="mt-2">{children}</div>
    </section>
  );
}

/** Paiement : total, remboursements déjà faits et bouton pour rembourser (le serveur appelle Stripe). */
function PaymentBlock({ o, onRefund }: { o: AdminOrder; onRefund: () => void }) {
  const left = Math.round((o.total - o.refunded) * 100) / 100;
  const logged = o.refunds.reduce((n, r) => n + r.amount, 0);
  const other = Math.round((o.refunded - logged) * 100) / 100; // remboursé hors panneau (ex. depuis Stripe)
  const canRefund = left > 0 && o.status !== "pending" && (o.paidAt !== null);
  return (
    <Block title="Paiement">
      <dl className="space-y-0.5 text-sm">
        <div className="flex justify-between"><dt>Payé par le client</dt><dd>{euro(o.total)}{o.source === "simulation" ? " (test)" : ""}</dd></div>
        {o.refunded > 0 && <div className="flex justify-between text-red-700"><dt>Déjà remboursé</dt><dd>− {euro(o.refunded)}</dd></div>}
        <div className="flex justify-between font-bold"><dt>Encaissé</dt><dd>{euro(o.status === "cancelled" ? 0 : Math.max(0, o.total - o.refunded))}</dd></div>
      </dl>
      {o.refunds.length > 0 && (
        <ul className="mt-3 space-y-1 border-t border-ink/10 pt-3 text-sm">
          {o.refunds.map((r, i) => <li key={i} className="flex justify-between gap-3"><span className="text-ink-soft">{full(r.at)}{r.reason ? ` · ${r.reason}` : ""}</span><span>− {euro(r.amount)}</span></li>)}
          {other > 0.004 && <li className="flex justify-between gap-3"><span className="text-ink-soft">Autre remboursement (fait depuis Stripe)</span><span>− {euro(other)}</span></li>}
        </ul>
      )}
      {canRefund ? (
        <button type="button" className="btn btn-soft mt-3 !min-h-[44px] !text-base" onClick={onRefund}>{o.refunded > 0 ? "Rembourser un autre montant…" : "Rembourser…"}</button>
      ) : o.refunded > 0 ? (
        <p className="mt-3 text-sm font-bold text-ink-soft">Entièrement remboursée.</p>
      ) : null}
    </Block>
  );
}

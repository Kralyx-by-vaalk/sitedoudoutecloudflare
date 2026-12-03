"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { euro } from "@/lib/catalog";
import { downloadCsv } from "@/lib/csv";
import type { AdminOrder } from "@/lib/orders";
import { buildCustomers, counts, type Customer } from "@/lib/stats";
import Spinner from "../Spinner";
import { Card, Drawer } from "./ui";

type Account = { email: string; name: string; tel: string; createdAt: string };
type Seg = "all" | "new" | "loyal" | "none";
type Sort = "recent" | "spent" | "name";

const STATUS_FR: Record<string, string> = { paid: "Nouvelle", preparing: "En préparation", shipped: "Expédiée", delivered: "Livrée", cancelled: "Annulée", refunded: "Remboursée" };
const day = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString("fr-FR", { day: "numeric", month: "short", year: "numeric" }) : "—");
const initials = (n: string) => n.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]?.toUpperCase()).join("") || "?";
const DAY = 86400000;

export default function CustomersAdmin({ orders, onOpenOrder, say }: { orders: AdminOrder[] | null; onOpenOrder: (id: string) => void; say: (ok: boolean, t: string) => void }) {
  const [accounts, setAccounts] = useState<Account[] | null>(null);
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [loadErr, setLoadErr] = useState("");
  const [q, setQ] = useState("");
  const [seg, setSeg] = useState<Seg>("all");
  const [sort, setSort] = useState<Sort>("recent");
  const [openKey, setOpenKey] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const r = await fetch("/api/admin/customers", { cache: "no-store" });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error);
      setAccounts(d.accounts);
      setNotes(d.notes);
      setLoadErr("");
    } catch (e) {
      setLoadErr((e as Error).message || "Impossible de charger les clients.");
      setAccounts((a) => a ?? []);
    }
  }, []);
  useEffect(() => { void load(); }, [load]);

  const all = useMemo(() => (orders && accounts ? buildCustomers(orders, accounts) : []), [orders, accounts]);
  const shown = useMemo(() => {
    const needle = q.trim().toLowerCase();
    const now = Date.now();
    const list = all.filter((c) =>
      (!needle || `${c.name} ${c.email} ${c.phone}`.toLowerCase().includes(needle)) &&
      (seg === "all" || (seg === "new" ? c.first && now - new Date(c.first).getTime() < 30 * DAY : seg === "loyal" ? c.count >= 2 : c.count === 0)));
    return list.sort((a, b) => (sort === "spent" ? b.spent - a.spent : sort === "name" ? a.name.localeCompare(b.name, "fr") : (b.last ?? b.accountCreated ?? "").localeCompare(a.last ?? a.accountCreated ?? "")));
  }, [all, q, seg, sort]);
  const open = all.find((c) => c.key === openKey) ?? null;

  if (!orders || !accounts) return <p className="flex items-center justify-center gap-2 py-16 text-ink-soft"><Spinner />Chargement…</p>;

  const segs: [Seg, string, number][] = [
    ["all", "Tous", all.length],
    ["new", "Nouveaux (30 j)", all.filter((c) => c.first && Date.now() - new Date(c.first).getTime() < 30 * DAY).length],
    ["loyal", "Fidèles (2 achats +)", all.filter((c) => c.count >= 2).length],
    ["none", "Sans achat", all.filter((c) => c.count === 0).length],
  ];

  const exportCsv = () =>
    downloadCsv(`clients-${new Date().toISOString().slice(0, 10)}.csv`, ["Nom", "E-mail", "Téléphone", "Commandes", "Total dépensé (€)", "Panier moyen (€)", "Premier achat", "Dernier achat", "Compte en ligne", "Note"],
      all.map((c) => [c.name, c.email, c.phone, c.count, c.spent, c.avg, c.first ? day(c.first) : "", c.last ? day(c.last) : "", c.hasAccount ? "oui" : "non", notes[c.email] ?? ""]));

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-3">
        <input type="search" className="field min-w-0 flex-1 basis-56" placeholder="Rechercher un nom, un e-mail, un téléphone…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Rechercher un client" />
        <select className="field !w-auto" value={sort} onChange={(e) => setSort(e.target.value as Sort)} aria-label="Trier par">
          <option value="recent">Dernier achat</option>
          <option value="spent">Plus gros clients</option>
          <option value="name">Nom (A → Z)</option>
        </select>
        <button type="button" className="btn btn-soft !min-h-[48px] !px-4 !text-sm" onClick={exportCsv}>⬇ Exporter (Excel)</button>
      </div>
      <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4">
        {segs.map(([k, label, n]) => <button key={k} type="button" className="chip shrink-0 whitespace-nowrap" aria-pressed={seg === k} onClick={() => setSeg(k)}>{label} <span className="opacity-70">{n}</span></button>)}
      </div>
      {loadErr && <p className="rounded-2xl bg-butter px-4 py-2 text-sm font-bold">⚠️ {loadErr} Les comptes sans achat peuvent manquer. <button type="button" className="underline" onClick={() => void load()}>Réessayer</button></p>}

      {shown.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-ink/30 bg-white p-8 text-center">
          <p className="text-xl font-bold">{q || seg !== "all" ? "Aucun client trouvé" : "Pas encore de client"}</p>
          <p className="mt-1 text-ink-soft">{q || seg !== "all" ? "Essayez un autre filtre." : "Chaque personne qui commande apparaît ici automatiquement."}</p>
        </div>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-ink/10 bg-white">
          <div className="hidden grid-cols-[1fr_90px_110px_130px] gap-3 border-b border-ink/10 bg-lavender/40 px-4 py-2 text-sm font-bold text-ink-soft md:grid">
            <span>Client</span><span className="text-right">Commandes</span><span className="text-right">Dépensé</span><span className="text-right">Dernier achat</span>
          </div>
          <ul className="divide-y divide-ink/10">
            {shown.map((c) => (
              <li key={c.key}>
                <button type="button" onClick={() => setOpenKey(c.key)} className="grid min-h-[64px] w-full grid-cols-[auto_1fr_auto] items-center gap-3 px-4 py-2.5 text-left transition-colors hover:bg-lavender/30 md:grid-cols-[1fr_90px_110px_130px]">
                  <span className="flex min-w-0 items-center gap-3">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-lavender font-bold">{initials(c.name)}</span>
                    <span className="min-w-0">
                      <span className="block truncate font-bold">{c.name}{notes[c.email] && <span title="Note interne" className="ml-1.5">📝</span>}</span>
                      <span className="block truncate text-sm text-ink-soft">{c.email}</span>
                    </span>
                  </span>
                  <span className="hidden text-right md:block">{c.count}</span>
                  <span className="text-right font-bold md:font-normal">{c.count ? euro(c.spent) : "—"}<span className="block text-xs font-normal text-ink-soft md:hidden">{c.count} cmd</span></span>
                  <span className="hidden text-right text-sm text-ink-soft md:block">{c.last ? day(c.last) : c.hasAccount ? "Compte seul" : "—"}</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}

      {open && <CustomerDrawer key={open.key} c={open} note={notes[open.email] ?? ""} onClose={() => setOpenKey(null)} onOpenOrder={onOpenOrder} say={say}
        onNote={(n) => setNotes((m) => ({ ...m, [open.email]: n }))} onDeleted={() => { setOpenKey(null); void load(); }} />}
    </div>
  );
}

function CustomerDrawer({ c, note: initialNote, onClose, onOpenOrder, say, onNote, onDeleted }: { c: Customer; note: string; onClose: () => void; onOpenOrder: (id: string) => void; say: (ok: boolean, t: string) => void; onNote: (n: string) => void; onDeleted: () => void }) {
  const [note, setNote] = useState(initialNote);
  const [saved, setSaved] = useState(initialNote);
  const [busy, setBusy] = useState<"note" | "del" | null>(null);
  const [confirmDel, setConfirmDel] = useState(false);

  const saveNote = async () => {
    setBusy("note");
    try {
      const r = await fetch("/api/admin/customers", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email: c.email, note }) });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(d.error ?? "Erreur.");
      setSaved(note.trim());
      onNote(note.trim());
      say(true, "Note enregistrée ✓");
    } catch (e) {
      say(false, (e as Error).message);
    }
    setBusy(null);
  };

  const del = async () => {
    setBusy("del");
    try {
      const r = await fetch(`/api/admin/customers?email=${encodeURIComponent(c.email)}`, { method: "DELETE" });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(d.error ?? "Erreur.");
      say(true, "Données du client supprimées.");
      onDeleted();
    } catch (e) {
      say(false, (e as Error).message);
      setBusy(null);
      setConfirmDel(false);
    }
  };

  const relay = c.orders.find((o) => o.relay)?.relay;
  return (
    <Drawer
      title={c.name}
      subtitle={<>Client depuis le {day(c.first ?? c.accountCreated)}{c.hasAccount ? " · compte en ligne" : " · sans compte"}</>}
      onClose={onClose}
      footer={<>
        <a className="btn btn-soft !min-h-[48px] !text-base" href={`mailto:${c.email}`}>✉ Écrire</a>
        {c.phone && <a className="btn btn-soft !min-h-[48px] !text-base" href={`tel:${c.phone.replace(/\s/g, "")}`}>📞 Appeler</a>}
      </>}
    >
      <div className="grid grid-cols-3 gap-2 text-center">
        {[["Commandes", String(c.count)], ["Dépensé", euro(c.spent)], ["Panier moyen", c.count ? euro(c.avg) : "—"]].map(([l, v]) => (
          <div key={l} className="rounded-2xl border border-ink/10 bg-white p-3"><p className="text-xs font-bold text-ink-soft">{l}</p><p className="font-display text-xl font-bold">{v}</p></div>
        ))}
      </div>

      <Card title="Coordonnées">
        <p className="break-all"><a className="underline underline-offset-4" href={`mailto:${c.email}`}>{c.email}</a></p>
        {c.phone && <p><a className="underline underline-offset-4" href={`tel:${c.phone.replace(/\s/g, "")}`}>{c.phone}</a></p>}
        {relay && <p className="mt-2 text-sm text-ink-soft">Dernier point relais : {relay.name}, {relay.zip} {relay.city}</p>}
      </Card>

      <Card title={`Commandes (${c.orders.length})`}>
        {c.orders.length === 0 ? <p className="text-ink-soft">Aucune commande : ce client a seulement créé un compte.</p> : (
          <ul className="-my-1 divide-y divide-ink/10">
            {c.orders.map((o) => (
              <li key={o.id}>
                <button type="button" className="flex min-h-[52px] w-full items-center gap-3 py-2 text-left" onClick={() => onOpenOrder(o.id)}>
                  <span className="min-w-0 flex-1">
                    <span className="block font-bold">{o.number}{o.source === "simulation" && <span className="ml-2 rounded-full border border-dashed border-ink/50 px-2 text-xs">TEST</span>}</span>
                    <span className="block text-sm text-ink-soft">{day(o.paidAt ?? o.createdAt)} · {STATUS_FR[o.status] ?? o.status}{o.refunded > 0 && o.status !== "refunded" ? ` · remboursé ${euro(o.refunded)}` : ""}</span>
                  </span>
                  <span className={counts(o) ? "font-bold" : "text-ink-soft line-through"}>{euro(o.total)}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Card title="Note interne" hint="Visible uniquement par vous (ex. « préfère être livrée à Rochefort »).">
        <textarea className="field min-h-[96px] !rounded-2xl" maxLength={2000} value={note} onChange={(e) => setNote(e.target.value)} />
        {note.trim() !== saved && <button type="button" className="btn btn-mint mt-2 !min-h-[44px] !text-base" aria-busy={busy === "note"} disabled={!!busy} onClick={() => void saveNote()}>{busy === "note" ? "Enregistrement…" : "Enregistrer la note"}</button>}
      </Card>

      <details className="rounded-2xl border border-ink/10 bg-white p-4">
        <summary className="min-h-[32px] cursor-pointer font-bold text-red-700">Supprimer les données de ce client (RGPD)</summary>
        <p className="mt-2 text-sm text-ink-soft">Son nom, e-mail, téléphone, adresses et compte sont effacés. Ses commandes restent dans votre comptabilité mais deviennent anonymes. Impossible à annuler. Refusé si une commande est encore en cours.</p>
        {!confirmDel ? (
          <button type="button" className="mt-3 min-h-[44px] font-bold text-red-700 underline underline-offset-4" onClick={() => setConfirmDel(true)}>Supprimer…</button>
        ) : (
          <div className="mt-3 flex flex-wrap items-center gap-3">
            <button type="button" className="btn !min-h-[44px] !bg-red-600 !text-base !text-white" aria-busy={busy === "del"} disabled={!!busy} onClick={() => void del()}>{busy === "del" ? "Suppression…" : `Oui, supprimer ${c.name}`}</button>
            <button type="button" className="min-h-[44px] font-bold underline underline-offset-4" disabled={!!busy} onClick={() => setConfirmDel(false)}>Annuler</button>
          </div>
        )}
      </details>
    </Drawer>
  );
}

"use client";

import { useMemo, useState } from "react";
import { KIND_LABEL, KINDS, STATUS_ADMIN, type Kind, type ReqStatus, type SupportRequest } from "@/lib/support-types";
import Spinner from "../Spinner";
import type { RequestsStore } from "./useRequests";
import { Card, Drawer } from "./ui";

const PILL: Record<ReqStatus, string> = { new: "bg-rose-deep", in_progress: "bg-butter", resolved: "bg-mint", rejected: "bg-lavender" };
type Filter = "open" | "new" | "in_progress" | "done" | "all";
const FILTERS: { k: Filter; label: string; match: (s: ReqStatus) => boolean }[] = [
  { k: "open", label: "À traiter", match: (s) => s === "new" || s === "in_progress" },
  { k: "new", label: "Nouvelles", match: (s) => s === "new" },
  { k: "in_progress", label: "En cours", match: (s) => s === "in_progress" },
  { k: "done", label: "Terminées", match: (s) => s === "resolved" || s === "rejected" },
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
const full = (iso: string) => new Date(iso).toLocaleString("fr-FR", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

function Detail({ r, store, onClose, onOpenOrder, say }: { r: SupportRequest; store: RequestsStore; onClose: () => void; onOpenOrder: (id: string) => void; say: (ok: boolean, t: string) => void }) {
  const [reply, setReply] = useState("");
  const [note, setNote] = useState(r.internalNote);
  const [busy, setBusy] = useState("");

  const apply = (n: SupportRequest) => store.setRequests((cur) => cur?.map((x) => (x.id === n.id ? n : x)) ?? cur);
  const call = async (method: "PATCH" | "POST", body: Record<string, unknown>) => {
    const res = await fetch("/api/admin/requests", { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: r.id, ...body }) });
    const d = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(d.error ?? "Une erreur est survenue.");
    return d;
  };
  const setStatus = async (status: ReqStatus) => {
    setBusy(status);
    try { apply((await call("PATCH", { status })).request); } catch (e) { say(false, (e as Error).message); }
    setBusy("");
  };
  const saveNote = async () => {
    if (note.trim() === r.internalNote) return;
    setBusy("note");
    try { apply((await call("PATCH", { note })).request); say(true, "Note enregistrée ✓"); } catch (e) { say(false, (e as Error).message); }
    setBusy("");
  };
  const send = async () => {
    if (!reply.trim()) return;
    setBusy("reply");
    try {
      const d = await call("POST", { body: reply });
      apply(d.request);
      setReply("");
      say(d.mailed, d.mailed ? "Réponse envoyée au client ✓" : "Réponse enregistrée, mais l'e-mail n'est pas parti (SMTP non configuré ?).");
    } catch (e) { say(false, (e as Error).message); }
    setBusy("");
  };

  return (
    <Drawer
      title={<>{KIND_LABEL[r.kind]} <span className="font-normal text-ink-soft">· {r.number}</span></>}
      subtitle={<span className="flex flex-wrap items-center gap-2"><span className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${PILL[r.status]}`}>{STATUS_ADMIN[r.status]}</span>reçue {ago(r.createdAt)}</span>}
      onClose={onClose}
      footer={
        <>
          {r.status !== "resolved" && <button type="button" className="btn btn-mint !min-h-[44px] !px-4 !text-sm" disabled={!!busy} onClick={() => void setStatus("resolved")}>✓ Marquer traitée</button>}
          {r.status === "new" && <button type="button" className="btn btn-soft !min-h-[44px] !px-4 !text-sm" disabled={!!busy} onClick={() => void setStatus("in_progress")}>Prendre en charge</button>}
          {r.status !== "rejected" && r.status !== "resolved" && <button type="button" className="btn btn-soft !min-h-[44px] !px-4 !text-sm" disabled={!!busy} onClick={() => void setStatus("rejected")}>Refuser</button>}
          {(r.status === "resolved" || r.status === "rejected") && <button type="button" className="btn btn-soft !min-h-[44px] !px-4 !text-sm" disabled={!!busy} onClick={() => void setStatus("new")}>Rouvrir</button>}
        </>
      }
    >
      <Card title="Client">
        <p className="font-bold">{r.name}</p>
        <p><a className="underline underline-offset-4" href={`mailto:${r.email}`}>{r.email}</a></p>
        {r.orderId && <button type="button" className="btn btn-soft mt-3 !min-h-[44px] !px-4 !text-sm" onClick={() => onOpenOrder(r.orderId!)}>Ouvrir la commande {r.orderNumber} (rembourser…) →</button>}
        {!r.orderId && r.orderNumber && <p className="mt-2 text-sm text-ink-soft">Commande {r.orderNumber}</p>}
      </Card>

      {(r.reason || r.items.length > 0) && (
        <Card title="Détails">
          {r.reason && <p><span className="text-ink-soft">Motif :</span> <strong>{r.reason}</strong></p>}
          {r.items.length > 0 && <p><span className="text-ink-soft">Articles concernés :</span> {r.items.join(" · ")}</p>}
        </Card>
      )}

      <Card title="Conversation">
        <div className="space-y-2">
          <div className="rounded-2xl bg-lavender/60 p-3"><p className="mb-1 text-xs font-bold text-ink-soft">{r.name} · {full(r.createdAt)}</p><p className="whitespace-pre-wrap">{r.message}</p></div>
          {r.messages.map((m) => (
            <div key={m.id} className={`rounded-2xl p-3 ${m.author === "admin" ? "bg-mint" : "bg-lavender/60"}`}>
              <p className="mb-1 text-xs font-bold text-ink-soft">{m.author === "admin" ? "Vous" : r.name} · {full(m.at)}</p>
              <p className="whitespace-pre-wrap">{m.body}</p>
            </div>
          ))}
        </div>
        <label htmlFor="rep" className="mb-1 mt-4 block font-bold">Répondre au client</label>
        <textarea id="rep" rows={4} className="field !rounded-2xl" value={reply} maxLength={5000} onChange={(e) => setReply(e.target.value)} placeholder="Votre réponse part par e-mail et apparaît dans son compte." />
        <button type="button" className="btn mt-2 !min-h-[44px]" disabled={!reply.trim() || !!busy} aria-busy={busy === "reply"} onClick={() => void send()}>{busy === "reply" ? "Envoi…" : "Envoyer la réponse"}</button>
      </Card>

      <Card title="Note interne" hint="Visible par vous seulement.">
        <textarea rows={3} className="field !rounded-2xl" value={note} maxLength={2000} onChange={(e) => setNote(e.target.value)} onBlur={() => void saveNote()} />
      </Card>
    </Drawer>
  );
}

export default function RequestsAdmin({ store, initialOpen, onOpenOrder, say }: { store: RequestsStore; initialOpen?: string; onOpenOrder: (id: string) => void; say: (ok: boolean, t: string) => void }) {
  const [filter, setFilter] = useState<Filter>("open");
  const [kind, setKind] = useState<Kind | "all">("all");
  const [q, setQ] = useState("");
  const [openId, setOpenId] = useState<string | null>(initialOpen ?? null);
  const { requests, err } = store;

  const shown = useMemo(() => {
    const needle = q.trim().toLowerCase();
    const f = FILTERS.find((x) => x.k === filter)!;
    return (requests ?? []).filter((r) => f.match(r.status) && (kind === "all" || r.kind === kind) && (!needle || `${r.number} ${r.name} ${r.email} ${r.orderNumber} ${r.message}`.toLowerCase().includes(needle)));
  }, [requests, filter, kind, q]);

  if (!requests)
    return err ? (
      <div className="rounded-2xl border border-ink/10 bg-white p-6 text-center"><p className="font-bold">{err}</p><button type="button" className="btn mt-4" onClick={() => void store.load()}>Réessayer</button></div>
    ) : (
      <p className="flex items-center justify-center gap-2 py-16 text-ink-soft"><Spinner />Chargement…</p>
    );

  const open = requests.find((r) => r.id === openId) ?? null;
  const count = (f: Filter) => requests.filter((r) => FILTERS.find((x) => x.k === f)!.match(r.status)).length;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-3">
        <input type="search" className="field min-w-0 flex-1 basis-48" placeholder="Rechercher (n°, nom, e-mail, commande…)" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Rechercher" />
        <select className="field w-auto" value={kind} onChange={(e) => setKind(e.target.value as Kind | "all")} aria-label="Type de demande">
          <option value="all">Tous les types</option>
          {KINDS.map((k) => <option key={k} value={k}>{KIND_LABEL[k]}</option>)}
        </select>
      </div>
      <div className="no-scrollbar flex gap-2 overflow-x-auto py-1">
        {FILTERS.map((f) => <button key={f.k} type="button" className="chip shrink-0 whitespace-nowrap" aria-pressed={filter === f.k} onClick={() => setFilter(f.k)}>{f.label} ({count(f.k)})</button>)}
      </div>

      {shown.length === 0 ? (
        <p className="py-10 text-center text-ink-soft">{requests.length === 0 ? "Aucune demande pour l'instant. Elles arriveront ici (et par e-mail)." : "Aucune demande dans ce filtre."}</p>
      ) : (
        <ul className="space-y-2">
          {shown.map((r) => (
            <li key={r.id}>
              <button type="button" onClick={() => setOpenId(r.id)} className={`flex w-full items-center gap-3 rounded-2xl border bg-white p-3 text-left transition-colors hover:bg-lavender/40 ${r.status === "new" ? "border-rose-deep" : "border-ink/10"}`}>
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-bold">{KIND_LABEL[r.kind]} <span className="font-normal text-ink-soft">· {r.name}{r.orderNumber ? ` · ${r.orderNumber}` : ""}</span></span>
                  <span className="block truncate text-sm text-ink-soft">{r.message}</span>
                </span>
                <span className="shrink-0 text-right">
                  <span className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-bold ${PILL[r.status]}`}>{STATUS_ADMIN[r.status]}</span>
                  <span className="block text-xs text-ink-soft">{ago(r.updatedAt)}</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {open && <Detail key={open.id} r={open} store={store} onClose={() => setOpenId(null)} onOpenOrder={onOpenOrder} say={say} />}
    </div>
  );
}

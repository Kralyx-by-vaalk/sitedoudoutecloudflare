"use client";

import { useEffect, useRef, useState } from "react";
import Spinner from "@/components/Spinner";
import { KIND_LABEL, STATUS_CLIENT, type CustomerRequest } from "@/lib/support-types";
import RequestForm from "./RequestForm";
import { dateFr, Pill, REQ_PILL } from "./shared";
import type { AccountData } from "./useAccountData";

const when = (iso: string) => new Date(iso).toLocaleString("fr-FR", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

type Bubble = { id: string; from: "admin" | "me"; body: string; at: string };

function Item({ r, onChange, startOpen }: { r: CustomerRequest; onChange: (r: CustomerRequest) => void; startOpen?: boolean }) {
  const [open, setOpen] = useState(Boolean(startOpen));
  const box = useRef<HTMLDivElement>(null);
  const root = useRef<HTMLLIElement>(null);
  const bubbles: Bubble[] = [{ id: "first", from: "me", body: r.message, at: r.createdAt }, ...r.messages.map((m): Bubble => ({ id: m.id, from: m.author === "admin" ? "admin" : "me", body: m.body, at: m.at }))];
  // La fenêtre des messages montre les 2 derniers ; les plus anciens sont au-dessus (on fait défiler). On se place toujours sur le dernier.
  useEffect(() => {
    if (open && box.current) box.current.scrollTop = box.current.scrollHeight;
  }, [open, bubbles.length]);
  useEffect(() => {
    if (startOpen) root.current?.scrollIntoView({ block: "start" });
  }, [startOpen]);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!text.trim() || busy) return;
    setBusy(true);
    setErr("");
    try {
      const res = await fetch("/api/account/requests", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "message", id: r.id, body: text }) });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(d.error ?? "Envoi impossible.");
      onChange(d.request);
      setText("");
    } catch (x) {
      setErr((x as Error).message);
    }
    setBusy(false);
  };

  return (
    <li ref={root} className="sticker scroll-mt-20 rounded-3xl bg-white">
      <button type="button" aria-expanded={open} onClick={() => setOpen((o) => !o)} className="flex w-full flex-wrap items-center gap-x-4 gap-y-2 p-4 text-left">
        <span className="min-w-0 flex-1 basis-48">
          <span className="block text-lg font-bold">{KIND_LABEL[r.kind]}</span>
          <span className="block text-sm text-ink-soft">{r.number} · {dateFr(r.createdAt)}{r.orderNumber ? ` · commande ${r.orderNumber}` : ""}</span>
        </span>
        <Pill cls={REQ_PILL[r.status]}>{STATUS_CLIENT[r.status]}</Pill>
        <span aria-hidden="true" className="font-bold">{open ? "▲" : "▼"}</span>
      </button>
      {open && (
        <div className="space-y-3 border-t-2 border-ink/10 p-4">
          {r.items.length > 0 && <p className="text-sm text-ink-soft"><strong className="text-ink">Articles :</strong> {r.items.join(" · ")}</p>}
          {r.reason && <p className="text-sm text-ink-soft"><strong className="text-ink">Motif :</strong> {r.reason}</p>}
          <div>
            {bubbles.length > 2 && <p className="mb-1 text-xs text-ink-soft">{bubbles.length} messages · faites défiler pour voir les plus anciens</p>}
            <div ref={box} tabIndex={0} aria-label="Messages de la demande" className="max-h-60 space-y-2 overflow-y-auto overscroll-contain rounded-2xl border-2 border-ink/10 p-2">
              {bubbles.map((m) => (
                <div key={m.id} className={`rounded-2xl p-3 ${m.from === "admin" ? "bg-mint" : "bg-lavender/60"}`}>
                  <p className="mb-1 text-xs font-bold text-ink-soft">{m.from === "admin" ? "Notre équipe" : "Vous"} · {when(m.at)}</p>
                  <p className="whitespace-pre-wrap">{m.body}</p>
                </div>
              ))}
            </div>
          </div>
          <form onSubmit={send} className="space-y-2">
            <label htmlFor={`m-${r.id}`} className="block font-bold">Ajouter un message</label>
            <textarea id={`m-${r.id}`} rows={3} className="field" maxLength={5000} value={text} onChange={(e) => setText(e.target.value)} />
            {err && <p role="alert" className="font-bold text-red-700">{err}</p>}
            <button type="submit" className="btn btn-soft !min-h-[44px]" disabled={busy || !text.trim()} aria-busy={busy}>{busy ? "Envoi…" : "Envoyer"}</button>
          </form>
        </div>
      )}
    </li>
  );
}

export default function RequestsPanel({ data, focus }: { data: AccountData; focus?: string | null }) {
  const { requests, orders } = data;
  const [form, setForm] = useState(false);
  if (!requests || !orders) return <p className="flex items-center justify-center gap-2 py-10 text-ink-soft" role="status"><Spinner />Chargement…</p>;
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-ink-soft">Remboursements, retours, garantie, questions : suivez tout ici.</p>
        <button type="button" className="btn" onClick={() => setForm(true)}>+ Nouvelle demande</button>
      </div>
      {requests.length === 0 ? (
        <div className="sticker blob-c bg-white p-6 text-center"><p className="font-bold">Aucune demande pour l&rsquo;instant.</p><p className="mt-1 text-ink-soft">Besoin d&rsquo;aide ? Ouvrez une commande pour un retour, ou écrivez-nous.</p></div>
      ) : (
        <ul className="space-y-3">{requests.map((r) => <Item key={r.id} r={r} startOpen={focus === r.number} onChange={(n) => data.setRequests((cur) => cur?.map((x) => (x.id === n.id ? n : x)) ?? cur)} />)}</ul>
      )}
      {form && <RequestForm orders={orders} onClose={() => setForm(false)} onSent={() => void data.load()} />}
    </div>
  );
}

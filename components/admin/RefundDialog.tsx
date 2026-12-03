"use client";

import { useEffect, useState } from "react";
import { euro } from "@/lib/catalog";
import type { AdminOrder } from "@/lib/orders";
import Spinner from "../Spinner";

const REASONS = ["Demande du client", "Article abîmé ou défectueux", "Erreur de commande", "Colis perdu", "Geste commercial", "Autre"];
const num = (s: string) => Number(s.replace(",", ".").replace(/[^\d.]/g, ""));

/** Fenêtre de remboursement : total, frais de port ou montant libre. Le serveur parle à Stripe, le gérant n'ouvre jamais Stripe. */
export default function RefundDialog({ order: o, onClose, onDone }: { order: AdminOrder; onClose: () => void; onDone: (o: AdminOrder) => void }) {
  const left = Math.round((o.total - o.refunded) * 100) / 100;
  const [mode, setMode] = useState<"all" | "ship" | "free">("all");
  const [free, setFree] = useState("");
  const [reason, setReason] = useState(REASONS[0]);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === "Escape" && !busy && onClose();
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [busy, onClose]);

  const shipOk = o.shipping > 0 && o.shipping <= left;
  const amount = mode === "all" ? left : mode === "ship" ? Math.min(o.shipping, left) : Math.round(num(free) * 100) / 100;
  const valid = amount > 0 && amount <= left;

  const go = async () => {
    setBusy(true);
    setErr("");
    try {
      const r = await fetch("/api/admin/refund", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: o.id, amount, reason, note }) });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(d.error ?? "Remboursement impossible.");
      onDone(d.order as AdminOrder);
    } catch (e) {
      setErr((e as Error).message || "Connexion impossible. Réessayez.");
      setBusy(false);
    }
  };

  const opt = (k: typeof mode, title: string, sub: string, disabled = false) => (
    <button type="button" disabled={disabled || busy} aria-pressed={mode === k} onClick={() => setMode(k)} className={`flex w-full items-center justify-between gap-3 rounded-2xl border-2 p-3 text-left transition-colors disabled:opacity-40 ${mode === k ? "border-ink bg-lavender" : "border-ink/15 bg-white hover:bg-lavender/40"}`}>
      <span><span className="block font-bold">{title}</span><span className="block text-sm text-ink-soft">{sub}</span></span>
      <span className={`h-5 w-5 shrink-0 rounded-full border-2 border-ink ${mode === k ? "bg-ink" : ""}`} aria-hidden />
    </button>
  );

  return (
    <div className="fixed inset-0 z-[65] flex items-end justify-center bg-ink/50 p-0 sm:items-center sm:p-4" onClick={() => !busy && onClose()}>
      <div role="dialog" aria-modal="true" aria-label={`Rembourser ${o.number}`} className="max-h-[94vh] w-full max-w-md overflow-y-auto rounded-t-[24px] bg-white p-5 sm:rounded-[24px]" onClick={(e) => e.stopPropagation()}>
        <h2 className="text-xl font-bold">Rembourser {o.number}</h2>
        <p className="mt-1 text-sm text-ink-soft">{o.name || "Le client"} a payé {euro(o.total)}{o.refunded > 0 ? ` · déjà remboursé ${euro(o.refunded)}` : ""}. Reste remboursable : <strong className="text-ink">{euro(left)}</strong>.</p>

        <div className="mt-4 space-y-2">
          {opt("all", `Tout rembourser · ${euro(left)}`, "Commande marquée « Remboursée »")}
          {opt("ship", `Les frais de livraison · ${euro(Math.min(o.shipping, left))}`, "Geste commercial, retard de livraison…", !shipOk)}
          {opt("free", "Autre montant", "Remboursement partiel (un article, un geste…)")}
          {mode === "free" && (
            <div className="relative">
              <input autoFocus inputMode="decimal" className="field pr-10" placeholder={`Max ${left.toLocaleString("fr-FR")}`} value={free} onChange={(e) => setFree(e.target.value)} aria-label="Montant à rembourser en euros" />
              <span className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 font-bold">€</span>
            </div>
          )}
          {mode === "free" && free !== "" && !valid && <p className="text-sm font-bold text-red-700">Entrez un montant entre 0,01 € et {euro(left)}.</p>}
        </div>

        <div className="mt-4">
          <label htmlFor="rf-reason" className="mb-1 block text-sm font-bold">Motif <span className="font-normal text-ink-soft">(pour votre suivi)</span></label>
          <select id="rf-reason" className="field" value={reason} disabled={busy} onChange={(e) => setReason(e.target.value)}>{REASONS.map((r) => <option key={r}>{r}</option>)}</select>
          <input className="field mt-2" maxLength={200} placeholder="Précision (facultatif)" value={note} disabled={busy} onChange={(e) => setNote(e.target.value)} aria-label="Précision" />
        </div>

        <p className="mt-4 rounded-2xl bg-butter px-3 py-2 text-sm">
          Le client est remboursé sur sa carte{o.source === "simulation" ? " (commande de test : aucun vrai paiement)" : ""} et reçoit un e-mail de confirmation. Il verra la somme sous 5 à 10 jours ouvrés. <strong>Un remboursement ne peut pas être annulé.</strong>
        </p>
        {err && <p role="alert" className="mt-3 font-bold text-red-700">{err}</p>}

        <div className="mt-4 flex flex-wrap gap-3">
          <button type="button" className="btn btn-soft !min-h-[48px]" disabled={busy} onClick={onClose}>Annuler</button>
          <button type="button" className="btn !min-h-[48px] flex-1" aria-busy={busy} disabled={busy || !valid} onClick={() => void go()}>{busy ? <><Spinner />Remboursement…</> : `Rembourser ${valid ? euro(amount) : ""}`}</button>
        </div>
      </div>
    </div>
  );
}

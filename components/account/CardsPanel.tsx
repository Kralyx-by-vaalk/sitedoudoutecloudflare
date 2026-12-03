"use client";

import { useCallback, useEffect, useState } from "react";
import Spinner from "@/components/Spinner";
import type { SavedCard } from "@/lib/stripe-customer";

const BRAND: Record<string, string> = { visa: "Visa", mastercard: "Mastercard", amex: "American Express", cartes_bancaires: "Carte Bancaire", discover: "Discover", jcb: "JCB", diners: "Diners Club", unionpay: "UnionPay" };

/** Cartes enregistrées chez Stripe (le site ne voit jamais le numéro) : afficher, ajouter, retirer. */
export default function CardsPanel() {
  const [cards, setCards] = useState<SavedCard[] | null>(null);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [ok, setOk] = useState(false);

  const load = useCallback(async () => {
    try {
      const r = await fetch("/api/account/payment-methods", { cache: "no-store" });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(d.error ?? "Impossible de charger vos cartes.");
      setCards(d.cards);
      setErr("");
    } catch (e) {
      setErr((e as Error).message);
      setCards((c) => c ?? []);
    }
  }, []);
  useEffect(() => {
    setOk(new URLSearchParams(window.location.search).get("carte") === "ok");
    void load();
  }, [load]);

  const add = async () => {
    setBusy("add");
    setErr("");
    try {
      const r = await fetch("/api/account/payment-methods", { method: "POST" });
      const d = await r.json().catch(() => ({}));
      if (!r.ok || !d.url) throw new Error(d.error ?? "Impossible d'ouvrir la page d'ajout.");
      window.location.href = d.url;
    } catch (e) {
      setErr((e as Error).message);
      setBusy(null);
    }
  };
  const remove = async (c: SavedCard) => {
    if (!window.confirm(`Retirer la carte ${BRAND[c.brand] ?? c.brand} •••• ${c.last4} ?`)) return;
    setBusy(c.id);
    setErr("");
    try {
      const r = await fetch(`/api/account/payment-methods?id=${encodeURIComponent(c.id)}`, { method: "DELETE" });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(d.error ?? "Suppression impossible.");
      setCards(d.cards);
    } catch (e) {
      setErr((e as Error).message);
    }
    setBusy(null);
  };

  return (
    <div className="space-y-4">
      <section className="sticker blob-c space-y-4 bg-white p-5 md:p-6">
        <div>
          <h2 className="text-2xl font-bold">Mes cartes</h2>
          <p className="text-ink-soft">Enregistrez une carte pour payer plus vite la prochaine fois. Elle est conservée de façon sécurisée par Stripe : nous ne voyons ni ne gardons jamais votre numéro de carte.</p>
        </div>
        {ok && <p role="status" className="rounded-2xl border-2 border-ink bg-mint px-4 py-2 font-bold">Carte ajoutée ✓</p>}
        {err && <p role="alert" className="rounded-2xl border-2 border-ink bg-butter px-4 py-2 font-bold">{err}</p>}
        {!cards ? (
          <p className="flex items-center gap-2 text-ink-soft" role="status"><Spinner />Chargement…</p>
        ) : cards.length === 0 ? (
          <p className="text-ink-soft">Aucune carte enregistrée.</p>
        ) : (
          <ul className="divide-y divide-ink/10">
            {cards.map((c) => (
              <li key={c.id} className="flex flex-wrap items-center gap-3 py-3">
                <span className="min-w-0 flex-1">
                  <span className="block font-bold">{BRAND[c.brand] ?? c.brand} •••• {c.last4}</span>
                  <span className={`block text-sm ${c.expired ? "font-bold text-red-700" : "text-ink-soft"}`}>{c.expired ? "Expirée · " : "Expire "}{String(c.expMonth).padStart(2, "0")}/{String(c.expYear).slice(-2)}</span>
                </span>
                <button type="button" className="min-h-[44px] font-bold text-red-700 underline underline-offset-4" onClick={() => void remove(c)} disabled={busy !== null} aria-busy={busy === c.id}>{busy === c.id ? "Suppression…" : "Retirer"}</button>
              </li>
            ))}
          </ul>
        )}
        <button type="button" className="btn" onClick={() => void add()} disabled={busy !== null} aria-busy={busy === "add"}>{busy === "add" ? "Ouverture de Stripe…" : "+ Ajouter une carte"}</button>
      </section>
      <p className="text-sm text-ink-soft">Au moment de payer, Stripe vous proposera vos cartes enregistrées et une case pour en enregistrer une nouvelle.</p>
    </div>
  );
}

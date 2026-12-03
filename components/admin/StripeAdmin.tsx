"use client";

import { useMemo, useState } from "react";
import { downloadCsv } from "@/lib/csv";
import { RANGES, rangeStart, type Range } from "@/lib/stats";
import type { StripePayout, StripeTx } from "@/lib/stripe-types";
import Spinner from "../Spinner";
import { useStripe } from "./useStripe";

const eur = (n: number) => n.toLocaleString("fr-FR", { style: "currency", currency: "EUR" });
const signed = (n: number) => (n > 0 ? "+" : n < 0 ? "−" : "") + eur(Math.abs(n));
const date = (iso: string) => new Date(iso).toLocaleDateString("fr-FR", { day: "numeric", month: "short", year: "numeric" });
const dateTime = (iso: string) => new Date(iso).toLocaleString("fr-FR", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

const PAYOUT: Record<StripePayout["status"], { label: string; cls: string }> = {
  paid: { label: "Arrivé en banque", cls: "bg-mint" },
  in_transit: { label: "En route vers la banque", cls: "bg-butter" },
  pending: { label: "Programmé", cls: "bg-butter" },
  failed: { label: "Échoué", cls: "bg-rose" },
  canceled: { label: "Annulé", cls: "bg-lavender" },
};

type Filter = "all" | "payment" | "refund" | "other";

function Tile({ label, value, tone, children }: { label: string; value: string; tone?: string; children?: React.ReactNode }) {
  return (
    <div className={`rounded-2xl border border-ink/10 p-4 ${tone ?? "bg-white"}`}>
      <p className="text-sm font-bold text-ink-soft">{label}</p>
      <p className="mt-1 font-display text-3xl font-bold leading-none">{value}</p>
      <div className="mt-2 min-h-[1.25rem] text-sm text-ink-soft">{children}</div>
    </div>
  );
}

export default function StripeAdmin({ onOpenOrder }: { onOpenOrder: (id: string) => void }) {
  const [range, setRange] = useState<Range>("30j");
  const [filter, setFilter] = useState<Filter>("all");
  const from = useMemo(() => rangeStart(range), [range]);
  const { data: d, err, loading, reload } = useStripe(from, false);

  if (!d) {
    return err ? (
      <div className="rounded-2xl border border-ink/10 bg-white p-6 text-center"><p className="font-bold">{err}</p><button type="button" className="btn mt-4" onClick={() => void reload()}>Réessayer</button></div>
    ) : (
      <p className="flex items-center justify-center gap-2 py-16 text-ink-soft"><Spinner />Lecture de Stripe…</p>
    );
  }

  const s = d.summary;
  const txs = (d.transactions ?? []).filter((t) => (filter === "all" ? true : filter === "other" ? t.kind !== "payment" && t.kind !== "refund" : t.kind === filter));
  const dash = `https://dashboard.stripe.com/${d.livemode ? "" : "test/"}`;
  const total = d.balance.available + d.balance.pending;

  const exportTx = () =>
    downloadCsv(`stripe-mouvements-${new Date().toISOString().slice(0, 10)}.csv`,
      ["Date", "Type", "Détail", "Commande", "Client", "Montant brut (€)", "Frais Stripe (€)", "Net (€)", "Disponible le"],
      (d.transactions ?? []).map((t: StripeTx) => [new Date(t.at).toLocaleString("fr-FR"), t.kind, t.label, t.order?.number ?? "", t.order?.name ?? "", t.gross, -t.fee, t.net, date(t.availableOn)]));

  return (
    <div className="space-y-6">
      {err && <p className="rounded-2xl bg-rose p-3 text-sm font-bold">{err}</p>}
      {!d.livemode && <p className="rounded-2xl bg-butter p-3 text-sm font-bold">Mode test : ces chiffres viennent de votre compte Stripe de test, pas de vrais paiements.</p>}

      {/* Mon argent */}
      <div className="grid gap-3 sm:grid-cols-3">
        <Tile label="Disponible" value={eur(d.balance.available)} tone="bg-mint">prêt à être viré sur votre banque</Tile>
        <Tile label="En attente" value={eur(d.balance.pending)}>paiements récents, pas encore libérés par Stripe</Tile>
        <Tile label="Prochain virement" value={d.nextPayout ? eur(d.nextPayout.amount) : "—"}>
          {d.nextPayout ? `arrive le ${date(d.nextPayout.arrival)}${d.nextPayout.bank ? ` · ${d.nextPayout.bank}` : ""}` : "aucun virement programmé"}
        </Tile>
      </div>
      <p className="-mt-3 text-sm text-ink-soft">
        Total à recevoir sur votre compte : <strong className="text-ink">{eur(total)}</strong>.{d.schedule ? ` ${d.schedule}` : ""}{" "}
        <a href={`${dash}balance/overview`} target="_blank" rel="noopener noreferrer" className="font-bold underline underline-offset-4">Ouvrir Stripe ↗</a>
      </p>

      {/* Période */}
      <div className="no-scrollbar -mx-1 flex gap-1 overflow-x-auto rounded-full border border-ink/10 bg-white p-1 sm:w-fit" role="group" aria-label="Période">
        {RANGES.map((r) => (
          <button key={r.k} type="button" aria-pressed={range === r.k} onClick={() => setRange(r.k)} className={`min-h-[40px] shrink-0 rounded-full px-4 text-sm font-bold transition-colors ${range === r.k ? "bg-ink text-white" : "hover:bg-lavender/60"}`}>{r.label}</button>
        ))}
      </div>

      <section className="rounded-2xl border border-ink/10 bg-white p-4 md:p-5" aria-busy={loading}>
        <h2 className="text-lg font-bold">Ce qui vous reste sur la période</h2>
        <p className="mb-3 text-sm text-ink-soft">Stripe garde ses frais même quand vous remboursez un client : ils sont donc déduits ici.</p>
        <dl className="divide-y divide-ink/10">
          <div className="flex items-baseline justify-between gap-3 py-2"><dt>Encaissé <span className="text-sm text-ink-soft">({s.paymentCount} paiement{s.paymentCount > 1 ? "s" : ""})</span></dt><dd className="font-bold">{eur(s.gross)}</dd></div>
          <div className="flex items-baseline justify-between gap-3 py-2"><dt>Remboursements <span className="text-sm text-ink-soft">({s.refundCount})</span></dt><dd className="font-bold text-red-700">{s.refunds ? `− ${eur(s.refunds)}` : eur(0)}</dd></div>
          <div className="flex items-baseline justify-between gap-3 py-2">
            <dt>Frais Stripe{d.feesLostOnRefunds ? <span className="block text-sm text-ink-soft">dont {eur(d.feesLostOnRefunds)} perdus sur des commandes remboursées</span> : null}</dt>
            <dd className="font-bold text-red-700">{s.fees ? `− ${eur(s.fees)}` : eur(0)}</dd>
          </div>
          {s.other !== 0 && <div className="flex items-baseline justify-between gap-3 py-2"><dt>Litiges et ajustements</dt><dd className="font-bold text-red-700">{s.other > 0 ? `− ${eur(s.other)}` : `+ ${eur(-s.other)}`}</dd></div>}
          <div className="flex items-baseline justify-between gap-3 py-3"><dt className="text-lg font-bold">Net pour vous</dt><dd className="font-display text-2xl font-bold">{eur(s.net)}</dd></div>
        </dl>
        {d.paidOut !== undefined && <p className="mt-1 text-sm text-ink-soft">Déjà arrivé en banque sur la période : <strong className="text-ink">{eur(d.paidOut)}</strong>.</p>}
        {d.truncated && <p className="mt-2 rounded-xl bg-butter p-2 text-sm font-bold">Beaucoup de mouvements : ces totaux sont partiels. Choisissez une période plus courte.</p>}
      </section>

      {/* Virements */}
      <section className="rounded-2xl border border-ink/10 bg-white p-4 md:p-5">
        <h2 className="text-lg font-bold">Virements vers ma banque</h2>
        <p className="mb-3 text-sm text-ink-soft">Chaque ligne = un versement de Stripe sur votre compte bancaire.</p>
        {!d.payouts || d.payouts.length === 0 ? <p className="text-ink-soft">Aucun virement pour l&rsquo;instant.</p> : (
          <ul className="divide-y divide-ink/10">
            {d.payouts.map((p) => (
              <li key={p.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-3">
                <span className="min-w-0 flex-1">
                  <span className="block font-bold">{date(p.arrival)}</span>
                  <span className="block truncate text-sm text-ink-soft">{p.bank || "Compte bancaire"} · {p.automatic ? "automatique" : "manuel"}{p.method === "Instantané" ? " · instantané" : ""}</span>
                </span>
                <span className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${PAYOUT[p.status]?.cls ?? "bg-lavender"}`}>{PAYOUT[p.status]?.label ?? p.status}</span>
                <span className="w-24 text-right font-bold">{eur(p.amount)}</span>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Mouvements */}
      <section className="rounded-2xl border border-ink/10 bg-white p-4 md:p-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-bold">Mouvements</h2>
          <button type="button" className="btn btn-soft !min-h-[40px] !px-4 !text-sm" onClick={exportTx}>⬇ Exporter (Excel)</button>
        </div>
        <div className="no-scrollbar mb-3 flex gap-2 overflow-x-auto">
          {([["all", "Tout"], ["payment", "Paiements"], ["refund", "Remboursements"], ["other", "Autres"]] as [Filter, string][]).map(([k, l]) => (
            <button key={k} type="button" className="chip shrink-0" aria-pressed={filter === k} onClick={() => setFilter(k)}>{l}</button>
          ))}
        </div>
        {txs.length === 0 ? <p className="text-ink-soft">Rien sur cette période.</p> : (
          <ul className="divide-y divide-ink/10">
            {txs.map((t) => {
              const row = (
                <>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-bold">{t.label}{t.order?.name ? <span className="font-normal text-ink-soft"> · {t.order.name}</span> : null}</span>
                    <span className="block text-sm text-ink-soft">{dateTime(t.at)}{t.fee ? ` · frais ${eur(t.fee)}` : ""}</span>
                  </span>
                  <span className="text-right">
                    <span className={`block font-bold ${t.net < 0 ? "text-red-700" : ""}`}>{signed(t.net)}</span>
                    {t.fee > 0 && <span className="block text-xs text-ink-soft">sur {eur(t.gross)}</span>}
                  </span>
                </>
              );
              return (
                <li key={t.id}>
                  {t.order ? <button type="button" className="flex min-h-[52px] w-full items-center gap-3 py-2 text-left" onClick={() => onOpenOrder(t.order!.id)}>{row}</button> : <div className="flex min-h-[52px] items-center gap-3 py-2">{row}</div>}
                </li>
              );
            })}
          </ul>
        )}
        {(d.transactions?.length ?? 0) >= 300 && <p className="mt-2 text-sm text-ink-soft">Les 300 derniers mouvements sont affichés ; les totaux ci-dessus portent sur toute la période.</p>}
      </section>
    </div>
  );
}

"use client";

import { useMemo, useState } from "react";
import { euro } from "@/lib/catalog";
import { downloadCsv } from "@/lib/csv";
import type { AdminOrder } from "@/lib/orders";
import { computeStats, counts, delta, net, RANGES, rangeStart, type Bar, type Range } from "@/lib/stats";
import Spinner from "../Spinner";
import { useStripe } from "./useStripe";

const eur0 = (n: number) => n.toLocaleString("fr-FR", { style: "currency", currency: "EUR", maximumFractionDigits: n >= 1000 ? 0 : 2 });
const STATUS_FR: Record<string, string> = { paid: "Nouvelle", preparing: "En préparation", shipped: "Expédiée", delivered: "Livrée", cancelled: "Annulée", refunded: "Remboursée" };
const dt = (iso: string) => new Date(iso).toLocaleDateString("fr-FR", { day: "numeric", month: "short" });

function Delta({ cur, prev }: { cur: number; prev: number | undefined | null }) {
  const d = delta(cur, prev);
  if (d === null) return <span className="text-sm text-ink-soft">&nbsp;</span>;
  const up = d >= 0;
  return <span className={`text-sm font-bold ${up ? "text-green-700" : "text-red-700"}`}>{up ? "▲" : "▼"} {Math.abs(d).toLocaleString("fr-FR", { maximumFractionDigits: 0 })} %<span className="ml-1 font-normal text-ink-soft">vs période précédente</span></span>;
}

function Tile({ label, value, children }: { label: string; value: string; children?: React.ReactNode }) {
  return (
    <div className="rounded-2xl border border-ink/10 bg-white p-4">
      <p className="text-sm font-bold text-ink-soft">{label}</p>
      <p className="mt-1 font-display text-3xl font-bold leading-none">{value}</p>
      <div className="mt-2 min-h-[1.25rem]">{children}</div>
    </div>
  );
}

/** Histogramme du chiffre d'affaires : survol / appui sur une barre pour voir le détail. */
function Chart({ bars }: { bars: Bar[] }) {
  const [hover, setHover] = useState<number | null>(null);
  const max = Math.max(...bars.map((b) => b.value), 1);
  const nice = (() => { const p = 10 ** Math.floor(Math.log10(max)); const m = max / p; return (m <= 1 ? 1 : m <= 2 ? 2 : m <= 5 ? 5 : 10) * p; })();
  const W = 640, H = 220, L = 44, B = 26, T = 8;
  const bw = (W - L) / bars.length;
  const y = (v: number) => T + (H - T - B) * (1 - v / nice);
  const sel = hover !== null ? bars[hover] : null;
  const every = Math.ceil(bars.length / 8);
  return (
    <div>
      <p className="min-h-[1.75rem] text-sm text-ink-soft" aria-live="polite">
        {sel ? <><strong className="text-ink">{eur0(sel.value)}</strong> · {sel.orders} commande{sel.orders > 1 ? "s" : ""} · <span className="capitalize">{sel.full}</span></> : "Passez sur une barre pour voir le détail."}
      </p>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label="Chiffre d'affaires sur la période" onMouseLeave={() => setHover(null)}>
        {[0, 0.5, 1].map((t) => (
          <g key={t}>
            <line x1={L} x2={W} y1={y(nice * t)} y2={y(nice * t)} stroke="#3E3560" strokeOpacity={t === 0 ? 0.35 : 0.1} />
            <text x={L - 6} y={y(nice * t) + 4} textAnchor="end" fontSize="11" fill="#6B6288">{eur0(nice * t).replace(/,00/, "")}</text>
          </g>
        ))}
        {bars.map((b, i) => {
          const h = Math.max(b.value > 0 ? 3 : 0, H - B - y(b.value));
          const x = L + i * bw + bw * 0.14;
          const w = bw * 0.72;
          return (
            <g key={i} onMouseEnter={() => setHover(i)} onClick={() => setHover(i)} style={{ cursor: "pointer" }}>
              <rect x={L + i * bw} y={T} width={bw} height={H - T - B} fill="transparent" />
              <rect x={x} y={H - B - h} width={w} height={h} rx={Math.min(5, w / 2)} fill={hover === i ? "#3E3560" : "#F7A8C6"} />
              {i % every === 0 && <text x={L + i * bw + bw / 2} y={H - 8} textAnchor="middle" fontSize="11" fill="#6B6288">{b.label}</text>}
            </g>
          );
        })}
      </svg>
    </div>
  );
}

export default function Dashboard({ orders, err, onRetry, onGoOrders, onGoClients, onGoStripe }: { orders: AdminOrder[] | null; err: string; onRetry: () => void; onGoOrders: (filter?: "new" | "preparing" | "shipped" | "all", openId?: string) => void; onGoClients: () => void; onGoStripe: () => void }) {
  const [range, setRange] = useState<Range>("30j");
  const s = useMemo(() => (orders ? computeStats(orders, range) : null), [orders, range]);
  const stripe = useStripe(useMemo(() => rangeStart(range), [range]), true);

  if (!orders || !s) {
    return err ? (
      <div className="rounded-2xl border border-ink/10 bg-white p-6 text-center"><p className="font-bold">{err}</p><button type="button" className="btn mt-4" onClick={onRetry}>Réessayer</button></div>
    ) : (
      <p className="flex items-center justify-center gap-2 py-16 text-ink-soft"><Spinner />Chargement…</p>
    );
  }

  const exportOrders = () =>
    downloadCsv(`commandes-${new Date().toISOString().slice(0, 10)}.csv`,
      ["N° commande", "Date", "Statut", "Client", "E-mail", "Téléphone", "Ville du point relais", "Articles", "Sous-total (€)", "Livraison (€)", "Total payé (€)", "Remboursé (€)", "Net encaissé (€)"],
      orders.filter((o) => o.source !== "simulation").map((o) => [o.number, new Date(o.paidAt ?? o.createdAt).toLocaleString("fr-FR"), STATUS_FR[o.status] ?? o.status, o.name, o.email, o.phone, o.relay?.city ?? "", o.items.map((i) => `${i.qty}× ${i.name}`).join(" | "), o.subtotal, o.shipping, o.total, o.refunded, o.status === "cancelled" ? 0 : net(o)]));

  const recent = orders.filter((o) => o.source !== "simulation").slice(0, 6);
  const none = s.cur.count === 0 && orders.length === 0;
  const todo = [
    { n: s.todo.fresh, label: "Nouvelles commandes", sub: "à accepter", f: "new" as const, hot: true },
    { n: s.todo.preparing, label: "En préparation", sub: "à expédier", f: "preparing" as const },
    { n: s.todo.shipped, label: "En route", sub: "chez le client bientôt", f: "shipped" as const },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="no-scrollbar -mx-1 flex gap-1 overflow-x-auto rounded-full border border-ink/10 bg-white p-1" role="group" aria-label="Période">
          {RANGES.map((r) => (
            <button key={r.k} type="button" aria-pressed={range === r.k} onClick={() => setRange(r.k)} className={`min-h-[40px] shrink-0 rounded-full px-4 text-sm font-bold transition-colors ${range === r.k ? "bg-ink text-white" : "hover:bg-lavender/60"}`}>{r.label}</button>
          ))}
        </div>
        <button type="button" className="btn btn-soft !min-h-[44px] !px-4 !text-sm" onClick={exportOrders}>⬇ Exporter les commandes (Excel)</button>
      </div>

      {/* À faire maintenant */}
      <div className="grid gap-3 sm:grid-cols-3">
        {todo.map((t) => (
          <button key={t.f} type="button" onClick={() => onGoOrders(t.f)} className={`flex items-center justify-between gap-3 rounded-2xl border p-4 text-left transition-colors ${t.hot && t.n > 0 ? "border-rose-deep bg-rose" : "border-ink/10 bg-white hover:bg-lavender/40"}`}>
            <span>
              <span className="block font-bold">{t.label}</span>
              <span className="block text-sm text-ink-soft">{t.n === 0 ? "rien à faire ✓" : t.sub}</span>
            </span>
            <span className="font-display text-4xl font-bold leading-none">{t.n}</span>
          </button>
        ))}
      </div>

      {none ? (
        <div className="rounded-2xl border border-dashed border-ink/30 bg-white p-8 text-center">
          <p className="text-xl font-bold">Les premières ventes apparaîtront ici ✨</p>
          <p className="mt-1 text-ink-soft">Chiffre d&rsquo;affaires, panier moyen, meilleurs articles… tout se calcule tout seul.</p>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Tile label="Chiffre d'affaires" value={eur0(s.cur.revenue)}>
              <Delta cur={s.cur.revenue} prev={s.prev?.revenue} />
              {s.cur.refunded > 0 && <span className="block text-sm text-ink-soft">dont {eur0(s.cur.refunded)} remboursés</span>}
            </Tile>
            <Tile label="Commandes" value={String(s.cur.count)}><Delta cur={s.cur.count} prev={s.prev?.count} /></Tile>
            <Tile label="Panier moyen" value={eur0(s.cur.avg)}><Delta cur={s.cur.avg} prev={s.prev?.avg} /></Tile>
            <Tile label="Clients" value={String(s.cur.customers)}>
              <span className="text-sm text-ink-soft">{s.cur.newCustomers} nouveau{s.cur.newCustomers > 1 ? "x" : ""}{s.cur.customers - s.cur.newCustomers > 0 ? ` · ${s.cur.customers - s.cur.newCustomers} fidèle${s.cur.customers - s.cur.newCustomers > 1 ? "s" : ""}` : ""}</span>
            </Tile>
          </div>


          {/* Argent réellement encaissé : après frais Stripe (même sur les remboursements) */}
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {stripe.data ? (
              <>
                <Tile label="Net après frais Stripe" value={eur0(stripe.data.summary.net)}>
                  <span className="text-sm text-ink-soft">remboursements et frais déduits</span>
                </Tile>
                <Tile label="Frais Stripe" value={stripe.data.summary.fees ? `− ${eur0(stripe.data.summary.fees)}` : eur0(0)}>
                  <span className="text-sm text-ink-soft">{stripe.data.summary.gross > 0 ? `${((stripe.data.summary.fees / stripe.data.summary.gross) * 100).toLocaleString("fr-FR", { maximumFractionDigits: 1 })} % des encaissements` : "\u00a0"}</span>
                </Tile>
                <Tile label="À recevoir de Stripe" value={eur0(stripe.data.balance.available + stripe.data.balance.pending)}>
                  <span className="text-sm text-ink-soft">dont {eur0(stripe.data.balance.available)} disponible</span>
                </Tile>
                <Tile label="Prochain virement" value={stripe.data.nextPayout ? eur0(stripe.data.nextPayout.amount) : "—"}>
                  <span className="text-sm text-ink-soft">{stripe.data.nextPayout ? `le ${new Date(stripe.data.nextPayout.arrival).toLocaleDateString("fr-FR", { day: "numeric", month: "short" })}` : "aucun programmé"}</span>
                </Tile>
              </>
            ) : stripe.err ? (
              <p className="col-span-full rounded-2xl border border-dashed border-ink/30 bg-white p-4 text-sm text-ink-soft">Frais et virements Stripe indisponibles : {stripe.err}</p>
            ) : (
              <p className="col-span-full flex items-center gap-2 rounded-2xl border border-ink/10 bg-white p-4 text-sm text-ink-soft"><Spinner />Lecture de Stripe…</p>
            )}
          </div>
          <div className="-mt-3 text-right text-sm"><button type="button" className="font-bold underline underline-offset-4" onClick={onGoStripe}>Voir mes encaissements et virements →</button></div>

          <section className="rounded-2xl border border-ink/10 bg-white p-4 md:p-5">
            <h2 className="text-lg font-bold">Chiffre d&rsquo;affaires</h2>
            <p className="mb-2 text-sm text-ink-soft">Après remboursements. Livraison incluse, annulations exclues.</p>
            <Chart key={range} bars={s.bars} />
          </section>

          <div className="grid gap-4 lg:grid-cols-2">
            <section className="rounded-2xl border border-ink/10 bg-white p-4 md:p-5">
              <h2 className="mb-3 text-lg font-bold">Meilleurs articles</h2>
              {s.top.length === 0 ? <p className="text-ink-soft">Pas encore de vente sur cette période.</p> : (
                <ol className="space-y-3">
                  {s.top.map((t, i) => (
                    <li key={t.name} className="flex items-center gap-3">
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-lavender font-bold">{i + 1}</span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-bold">{t.name}</span>
                        <span className="block text-sm text-ink-soft">{t.qty} vendu{t.qty > 1 ? "s" : ""}</span>
                      </span>
                      <span className="font-bold">{eur0(t.revenue)}</span>
                    </li>
                  ))}
                </ol>
              )}
            </section>

            <section className="rounded-2xl border border-ink/10 bg-white p-4 md:p-5">
              <div className="mb-3 flex items-center justify-between">
                <h2 className="text-lg font-bold">Dernières commandes</h2>
                <button type="button" className="text-sm font-bold underline underline-offset-4" onClick={() => onGoOrders("all")}>Tout voir</button>
              </div>
              <ul className="divide-y divide-ink/10">
                {recent.map((o) => (
                  <li key={o.id}>
                    <button type="button" className="flex min-h-[52px] w-full items-center gap-3 py-2 text-left" onClick={() => onGoOrders("all", o.id)}>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-bold">{o.name || "Client"} <span className="font-normal text-ink-soft">· {o.number}</span></span>
                        <span className="block text-sm text-ink-soft">{dt(o.paidAt ?? o.createdAt)} · {STATUS_FR[o.status] ?? o.status}</span>
                      </span>
                      <span className="font-bold">{euro(o.total)}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-ink-soft">
            <span>{orders.filter(counts).length} commande{orders.filter(counts).length > 1 ? "s" : ""} au total{s.testOrders > 0 ? ` · ${s.testOrders} commande${s.testOrders > 1 ? "s" : ""} de test ignorée${s.testOrders > 1 ? "s" : ""}` : ""}</span>
            <button type="button" className="font-bold underline underline-offset-4" onClick={onGoClients}>Voir les clients →</button>
          </div>
        </>
      )}
    </div>
  );
}

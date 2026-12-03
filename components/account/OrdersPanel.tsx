"use client";

import Link from "next/link";
import { useState } from "react";
import { useCart } from "@/components/CartProvider";
import Spinner from "@/components/Spinner";
import { euro } from "@/lib/catalog";
import type { CustomerOrder } from "@/lib/customer-types";
import { KIND_LABEL, STATUS_CLIENT, type CustomerRequest, type Kind, type ReqStatus } from "@/lib/support-types";
import RequestForm from "./RequestForm";
import { dateFr, ORDER_LABEL, Pill, REQ_PILL } from "./shared";
import type { AccountData } from "./useAccountData";

const summary = (o: CustomerOrder) => {
  const n = o.items.reduce((s, i) => s + i.qty, 0);
  const first = o.items[0]?.name ?? "";
  return o.items.length > 1 ? `${first} et ${o.items.length - 1} autre${o.items.length > 2 ? "s" : ""}` : n > 1 ? `${first} ×${n}` : first;
};

function Timeline({ o }: { o: CustomerOrder }) {
  if (o.status === "cancelled" || o.status === "refunded")
    return <p className="rounded-2xl bg-lavender p-3 font-bold">{o.status === "refunded" ? `Commande remboursée (${euro(o.refunded)}).` : "Commande annulée."}</p>;
  const steps = [
    { label: "Commande reçue", at: o.paidAt ?? o.createdAt },
    { label: "En préparation", at: o.preparingAt },
    { label: "Expédiée", at: o.shippedAt },
    { label: "Livrée", at: o.deliveredAt },
  ];
  const reached = o.status === "delivered" ? 3 : o.status === "shipped" ? 2 : o.status === "preparing" ? 1 : 0;
  return (
    <ol className="grid grid-cols-4 gap-1 text-center" aria-label="Avancement de la commande">
      {steps.map((s, i) => (
        <li key={s.label}>
          <div className="flex items-center">
            <span className={`h-1 flex-1 ${i === 0 ? "bg-transparent" : i <= reached ? "bg-ink" : "bg-ink/15"}`} />
            <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full border-2 border-ink text-sm font-bold ${i <= reached ? "bg-mint" : "bg-white"}`}>{i <= reached ? "✓" : ""}</span>
            <span className={`h-1 flex-1 ${i === 3 ? "bg-transparent" : i < reached ? "bg-ink" : "bg-ink/15"}`} />
          </div>
          <p className={`mt-1 text-xs font-bold sm:text-sm ${i <= reached ? "" : "text-ink-soft"}`}>{s.label}</p>
          {s.at && i <= reached && <p className="text-xs text-ink-soft">{dateFr(s.at)}</p>}
        </li>
      ))}
    </ol>
  );
}

function Detail({ o, data, onBack, onGoRequests }: { o: CustomerOrder; data: AccountData; onBack: () => void; onGoRequests: () => void }) {
  const cart = useCart();
  const [form, setForm] = useState<Kind | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; t: string } | null>(null);
  const reorderable = o.items.filter((i) => i.reorder);

  const reorder = () => {
    for (const i of o.items) if (i.reorder) cart.add(i.reorder, i.qty);
    cart.setOpen(true);
    if (reorderable.length < o.items.length) setMsg({ ok: false, t: "Certains articles ne sont plus proposés et n'ont pas été ajoutés." });
  };
  const cancel = async () => {
    if (!window.confirm(`Annuler la commande ${o.number} ? Vous serez remboursé(e) intégralement (${euro(o.total)}).`)) return;
    setBusy(true);
    setMsg(null);
    try {
      const r = await fetch("/api/account/orders", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "cancel", id: o.id }) });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(d.error ?? "Annulation impossible.");
      data.setOrders(d.orders);
      void data.load();
      setMsg({ ok: true, t: "Commande annulée. Le remboursement arrive sur votre moyen de paiement sous 5 à 10 jours ouvrés." });
    } catch (e) {
      setMsg({ ok: false, t: (e as Error).message });
    }
    setBusy(false);
  };

  const actions: { kind: Kind; label: string; show: boolean; why: string }[] = [
    { kind: "retractation", label: "Me rétracter / retourner", show: o.can.withdraw, why: "Non disponible pour cette commande" },
    { kind: "remboursement", label: "Demander un remboursement", show: o.can.refund, why: "Non disponible pour cette commande" },
    { kind: "livraison", label: "Problème de livraison", show: o.can.delivery, why: "Non disponible pour cette commande" },
    { kind: "garantie", label: "Garantie légale", show: o.can.warranty, why: "Non disponible pour cette commande" },
  ];

  return (
    <div className="space-y-5">
      <button type="button" onClick={onBack} className="min-h-[44px] font-bold underline underline-offset-4">← Mes commandes</button>

      <section className="sticker blob-c space-y-5 bg-white p-5 md:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-2xl font-bold">Commande {o.number}</h2>
            <p className="text-ink-soft">Passée le {dateFr(o.createdAt, true)}</p>
          </div>
          <Pill cls={ORDER_LABEL[o.status].pill}>{ORDER_LABEL[o.status].label}</Pill>
        </div>

        <Timeline o={o} />

        {(o.tracking || o.carrier) && (o.status === "shipped" || o.status === "delivered") && (
          <p className="rounded-2xl bg-sky p-3">
            <span className="font-bold">Suivi{o.carrier ? ` ${o.carrier}` : ""} :</span> {o.tracking || "numéro à venir"}{" "}
            {o.trackingUrl && <a href={o.trackingUrl} target="_blank" rel="noopener noreferrer" className="font-bold underline underline-offset-4">Suivre mon colis ↗</a>}
          </p>
        )}

        <div>
          <h3 className="mb-2 font-bold">Articles</h3>
          <ul className="divide-y divide-ink/10">
            {o.items.map((i, n) => (
              <li key={n} className="flex items-start justify-between gap-3 py-2">
                <span className="min-w-0">
                  <span className="block font-bold">{i.qty}× {i.name}</span>
                  {i.details.filter((d) => !d.startsWith("Pages (")).map((d) => <span key={d} className="block text-sm text-ink-soft">{d}</span>)}
                </span>
                <span className="shrink-0 font-bold">{euro(i.unit * i.qty)}</span>
              </li>
            ))}
          </ul>
          <dl className="mt-3 space-y-1 border-t-2 border-ink/10 pt-3">
            <div className="flex justify-between"><dt>Sous-total</dt><dd>{euro(o.subtotal)}</dd></div>
            <div className="flex justify-between"><dt>Livraison{o.carrier ? ` (${o.carrier})` : ""}</dt><dd>{o.shipping > 0 ? euro(o.shipping) : "Offerte"}</dd></div>
            <div className="flex justify-between text-lg font-bold"><dt>Total payé</dt><dd>{euro(o.total)}</dd></div>
            {o.refunds.map((f, n) => <div key={n} className="flex justify-between text-green-800"><dt>Remboursement du {dateFr(f.at)}</dt><dd>− {euro(f.amount)}</dd></div>)}
          </dl>
        </div>

        {o.relay && (
          <div>
            <h3 className="font-bold">Livraison en point relais</h3>
            <p className="text-ink-soft">{o.relay.name}<br />{o.relay.address}, {o.relay.zip} {o.relay.city}</p>
          </div>
        )}

        {msg && <p role={msg.ok ? "status" : "alert"} className={`rounded-2xl border-2 border-ink px-4 py-2 font-bold ${msg.ok ? "bg-mint" : "bg-butter"}`}>{msg.t}</p>}

        <div className="flex flex-wrap gap-3">
          {reorderable.length > 0 && o.status !== "pending" && <button type="button" className="btn btn-mint" onClick={reorder}>↻ Commander à nouveau</button>}
          {o.can.cancel && <button type="button" className="btn btn-soft" onClick={cancel} disabled={busy} aria-busy={busy}>{busy ? "Annulation…" : "Annuler la commande"}</button>}
          <Link href={`/compte/recu/${o.number}`} target="_blank" className="btn btn-soft">Reçu à imprimer</Link>
        </div>
        {o.can.cancel && <p className="-mt-3 text-sm text-ink-soft">Vous pouvez annuler tant que la commande n&rsquo;est pas passée en préparation : remboursement automatique.</p>}
      </section>

      <section className="sticker blob-c space-y-3 bg-butter p-5 md:p-6">
        <h3 className="text-xl font-bold">Un souci avec cette commande ?</h3>
        <div className="flex flex-wrap gap-2">
          {actions.map((a) => <button key={a.kind} type="button" disabled={!a.show} title={a.show ? undefined : a.why} className="btn btn-soft !min-h-[44px] !px-4 !text-sm disabled:cursor-not-allowed disabled:opacity-45" onClick={() => setForm(a.kind)}>{a.label}</button>)}
          <button type="button" className="btn btn-soft !min-h-[44px] !px-4 !text-sm" onClick={() => setForm("contact")}>Poser une question</button>
        </div>
        <ul className="space-y-1 text-sm text-ink-soft">
          {o.can.withdraw && <li>Rétractation possible {o.withdrawUntil ? `jusqu'au ${dateFr(o.withdrawUntil, true)}` : "dès la réception, pendant 14 jours"} (hors articles personnalisés).</li>}
          {!o.can.withdraw && o.items.length > 0 && o.items.every((i) => i.personalized) && o.status !== "cancelled" && o.status !== "refunded" && <li>Articles personnalisés : pas de rétractation possible, mais la garantie légale s&rsquo;applique.</li>}
          {o.warrantyUntil && o.can.warranty && <li>Garantie légale de conformité jusqu&rsquo;au {dateFr(o.warrantyUntil, true)}.</li>}
        </ul>
        {o.requests.length > 0 && (
          <div className="border-t-2 border-ink/10 pt-3">
            <p className="mb-1 flex flex-wrap items-center justify-between gap-2 font-bold">Demandes sur cette commande <button type="button" className="text-sm underline underline-offset-4" onClick={onGoRequests}>Voir mes demandes →</button></p>
            <ul className="space-y-1">{o.requests.map((r) => <li key={r.id} className="flex flex-wrap items-center gap-2 text-sm"><span className="font-bold">{r.number}</span><span>{KIND_LABEL[r.kind as Kind] ?? r.kind}</span><Pill cls={REQ_PILL[r.status as ReqStatus] ?? "bg-white"}>{STATUS_CLIENT[r.status as ReqStatus] ?? r.status}</Pill></li>)}</ul>
          </div>
        )}
      </section>

      {form && <RequestForm kind={form} order={o} orders={data.orders ?? []} onClose={() => setForm(null)} onSent={() => void data.load()} />}
    </div>
  );
}

export default function OrdersPanel({ data, openId, onOpen, onGoRequests }: { data: AccountData; openId: string | null; onOpen: (id: string | null) => void; onGoRequests: () => void }) {
  const { orders, err } = data;
  if (!orders) {
    return err ? (
      <div className="sticker blob-c bg-white p-6 text-center"><p className="font-bold">{err}</p><button type="button" className="btn mt-4" onClick={() => void data.load()}>Réessayer</button></div>
    ) : (
      <p className="flex items-center justify-center gap-2 py-10 text-ink-soft" role="status"><Spinner />Chargement de vos commandes…</p>
    );
  }
  const open = orders.find((o) => o.id === openId);
  if (open) return <Detail o={open} data={data} onBack={() => onOpen(null)} onGoRequests={onGoRequests} />;

  if (orders.length === 0)
    return (
      <div className="sticker blob-c bg-butter p-6 text-center">
        <p className="text-xl font-bold">Pas encore de commande</p>
        <p className="mt-1 text-ink-soft">Vos commandes apparaîtront ici, avec leur suivi.</p>
        <Link href="/collections/tout" className="btn mt-4">Voir la boutique</Link>
      </div>
    );

  return (
    <ul className="space-y-3">
      {orders.map((o) => (
        <li key={o.id}>
          <button type="button" onClick={() => onOpen(o.id)} className="sticker flex w-full flex-wrap items-center gap-x-4 gap-y-2 rounded-3xl bg-white p-4 text-left transition-transform hover:-translate-y-0.5">
            <span className="min-w-0 flex-1 basis-56">
              <span className="block text-lg font-bold">{o.number}</span>
              <span className="block truncate text-ink-soft">{summary(o)}</span>
              <span className="block text-sm text-ink-soft">{dateFr(o.createdAt)}</span>
            </span>
            {o.requests.some((r) => r.status === "new" || r.status === "in_progress") && <span className="text-sm font-bold" title="Une demande est en cours sur cette commande">💬 demande en cours</span>}
            <Pill cls={ORDER_LABEL[o.status].pill}>{ORDER_LABEL[o.status].label}</Pill>
            <span className="w-24 text-right text-lg font-bold">{euro(o.total)}</span>
          </button>
        </li>
      ))}
    </ul>
  );
}

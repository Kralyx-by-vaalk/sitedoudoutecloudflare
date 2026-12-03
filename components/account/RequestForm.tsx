"use client";

import { useMemo, useState } from "react";
import type { CustomerOrder } from "@/lib/customer-types";
import { KIND_HINT, KIND_LABEL, KINDS, REASONS, type CustomerRequest, type Kind } from "@/lib/support-types";
import { dateFr, Modal } from "./shared";

const INFO: Record<Kind, string> = {
  remboursement: "Une erreur dans votre commande, un paiement en double… Expliquez-nous et nous regardons ça rapidement.",
  retractation: "Vous avez 14 jours après la réception pour vous rétracter, sans avoir à vous justifier. Les articles personnalisés (prénom, livret sur mesure) ne peuvent pas être repris (art. L221-28 du Code de la consommation) : ils restent couverts par la garantie légale.",
  garantie: "La garantie légale de conformité protège votre achat pendant 2 ans après la livraison. Si l'article est défectueux ou ne correspond pas à sa description, nous le réparons, le remplaçons ou le remboursons. Une photo du problème nous aidera : répondez à l'e-mail de confirmation pour nous l'envoyer.",
  livraison: "Colis non reçu, abîmé ou en retard : dites-nous ce qui s'est passé, nous vérifions auprès du transporteur.",
  contact: "Une question, une remarque ? Écrivez-nous, on vous répond par e-mail et ici dans « Mes demandes ».",
};

const eligible = (o: CustomerOrder, k: Kind) =>
  k === "contact" ? true : k === "remboursement" ? o.can.refund : k === "retractation" ? o.can.withdraw : k === "garantie" ? o.can.warranty : o.can.delivery;

/** Demande du client : remboursement, rétractation, garantie, livraison ou question. `kind` / `order` fixés = depuis le détail d'une commande. */
export default function RequestForm({ kind: fixedKind, order: fixedOrder, orders, onClose, onSent }: { kind?: Kind; order?: CustomerOrder; orders: CustomerOrder[]; onClose: () => void; onSent: (r: CustomerRequest | null) => void }) {
  const [kind, setKind] = useState<Kind>(fixedKind ?? "contact");
  const [orderId, setOrderId] = useState(fixedOrder?.id ?? "");
  const [picked, setPicked] = useState<string[]>([]);
  const [reason, setReason] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [done, setDone] = useState<string | null>(null);

  const choices = useMemo(() => orders.filter((o) => eligible(o, kind)), [orders, kind]);
  const order = fixedOrder ?? orders.find((o) => o.id === orderId) ?? null;
  const label = (i: CustomerOrder["items"][number]) => `${i.qty}× ${i.name}`;
  const toggle = (l: string) => setPicked((p) => (p.includes(l) ? p.filter((x) => x !== l) : [...p, l]));
  const needsOrder = kind !== "contact";

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setErr("");
    try {
      const r = await fetch("/api/account/requests", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ kind, orderId: order?.id ?? "", items: picked, reason, message }) });
      const d = (await r.json().catch(() => ({}))) as { error?: string; number?: string; request?: CustomerRequest | null };
      if (!r.ok) throw new Error(d.error ?? "Envoi impossible.");
      setDone(d.number || "");
      onSent(d.request ?? null);
    } catch (x) {
      setErr((x as Error).message || "Envoi impossible. Réessayez dans un instant.");
    }
    setBusy(false);
  };

  if (done !== null)
    return (
      <Modal title="Demande envoyée ✓" onClose={onClose}>
        <p className="font-bold">{done ? `Votre demande ${done} est bien enregistrée.` : "Votre message est bien parti."}</p>
        <p className="mt-2 text-ink-soft">Nous vous répondons par e-mail, en général sous 2 jours ouvrés. Vous pouvez aussi suivre l&rsquo;avancement dans « Mes demandes ».</p>
        <button type="button" className="btn mt-5" onClick={onClose}>Fermer</button>
      </Modal>
    );

  return (
    <Modal title={fixedKind ? KIND_LABEL[fixedKind] : "Nouvelle demande"} onClose={onClose} busy={busy}>
      <form onSubmit={submit} className="space-y-4">
        {!fixedKind && (
          <fieldset>
            <legend className="mb-2 font-bold">De quoi s&rsquo;agit-il ?</legend>
            <div className="grid gap-2 sm:grid-cols-2">
              {KINDS.map((k) => (
                <button key={k} type="button" aria-pressed={kind === k} onClick={() => { setKind(k); setReason(""); setPicked([]); setOrderId(""); }} className={`rounded-2xl border-2 p-3 text-left transition-colors ${kind === k ? "border-ink bg-lavender" : "border-ink/20 bg-white hover:bg-lavender/40"}`}>
                  <span className="block font-bold">{KIND_LABEL[k]}</span>
                  <span className="block text-sm text-ink-soft">{KIND_HINT[k]}</span>
                </button>
              ))}
            </div>
          </fieldset>
        )}

        <p className="rounded-2xl bg-butter p-3 text-sm">{INFO[kind]}</p>

        {needsOrder && (
          <div>
            <label htmlFor="rq-order" className="mb-1 block font-bold">Commande concernée</label>
            {fixedOrder ? (
              <p className="rounded-2xl border-2 border-ink/20 px-4 py-3 font-bold">{fixedOrder.number} <span className="font-normal text-ink-soft">· {dateFr(fixedOrder.createdAt)}</span></p>
            ) : choices.length === 0 ? (
              <p className="rounded-2xl border-2 border-dashed border-ink/30 p-3 text-ink-soft">Aucune de vos commandes n&rsquo;est concernée par ce type de demande pour le moment.</p>
            ) : (
              <select id="rq-order" required className="field" value={orderId} onChange={(e) => { setOrderId(e.target.value); setPicked([]); }}>
                <option value="">Choisir une commande…</option>
                {choices.map((o) => <option key={o.id} value={o.id}>{o.number} · {dateFr(o.createdAt)}</option>)}
              </select>
            )}
          </div>
        )}

        {needsOrder && order && order.items.length > 0 && (
          <fieldset>
            <legend className="mb-1 font-bold">Articles concernés <span className="text-sm font-normal text-ink-soft">(rien de coché = toute la commande)</span></legend>
            <ul className="space-y-1">
              {order.items.map((i, n) => {
                const off = kind === "retractation" && i.personalized;
                return (
                  <li key={n}>
                    <label className={`flex min-h-[44px] cursor-pointer items-center gap-3 rounded-xl px-2 ${off ? "opacity-50" : ""}`}>
                      <input type="checkbox" className="h-5 w-5 accent-[#3E3560]" disabled={off} checked={picked.includes(label(i))} onChange={() => toggle(label(i))} />
                      <span>{label(i)}{off && <span className="ml-2 text-sm text-ink-soft">personnalisé : non repris</span>}</span>
                    </label>
                  </li>
                );
              })}
            </ul>
          </fieldset>
        )}

        {REASONS[kind].length > 0 && (
          <div>
            <label htmlFor="rq-reason" className="mb-1 block font-bold">Motif</label>
            <select id="rq-reason" className="field" value={reason} onChange={(e) => setReason(e.target.value)}>
              <option value="">{kind === "retractation" ? "Pas besoin de vous justifier" : "Choisir…"}</option>
              {REASONS[kind].map((r) => <option key={r} value={r}>{r}</option>)}
            </select>
          </div>
        )}

        <div>
          <label htmlFor="rq-msg" className="mb-1 block font-bold">{kind === "retractation" ? "Un mot pour nous (facultatif)" : "Votre message"}</label>
          <textarea id="rq-msg" rows={5} className="field" maxLength={5000} required={kind !== "retractation"} value={message} onChange={(e) => setMessage(e.target.value)} placeholder={kind === "garantie" ? "Que se passe-t-il avec l'article ? Depuis quand ?" : ""} />
        </div>

        {err && <p role="alert" className="rounded-2xl border-2 border-ink bg-butter px-4 py-2 font-bold">{err}</p>}
        <div className="flex flex-wrap gap-3">
          <button type="submit" className="btn" aria-busy={busy} disabled={busy || (needsOrder && !order)}>{busy ? "Envoi…" : "Envoyer la demande"}</button>
          <button type="button" className="btn btn-soft" onClick={onClose} disabled={busy}>Annuler</button>
        </div>
      </form>
    </Modal>
  );
}

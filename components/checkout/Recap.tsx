"use client";

import Link from "next/link";
import type { CartLine } from "../CartProvider";
import type { Customer } from "./types";
import { euro } from "@/lib/catalog";
import type { RelayPoint } from "@/lib/relay";

/** Étape 3 : récapitulatif légal, 1er clic. Produits, total final, point relais (modifiable), CGV, puis « Valider et passer au paiement ». */
export default function Recap({ lines, subtotal, shipping, carrierName, total, customer, relay, cgv, setCgv, pending, error, stripeMode, onEditContact, onEditRelay, onBack, onSubmit }: {
  lines: CartLine[];
  subtotal: number;
  shipping: number;
  carrierName: string;
  total: number;
  customer: Customer;
  relay: RelayPoint;
  cgv: boolean;
  setCgv: (v: boolean) => void;
  pending: boolean;
  error: string;
  stripeMode: boolean;
  onEditContact: () => void;
  onEditRelay: () => void;
  onBack: () => void;
  onSubmit: () => void;
}) {
  return (
    <form onSubmit={(e) => { e.preventDefault(); if (cgv && !pending) onSubmit(); }} className="mx-auto max-w-3xl space-y-6">
      <h2 className="text-2xl font-bold">Récapitulatif de votre commande</h2>

      <section className="sticker blob-c bg-white p-6" aria-label="Articles">
        <ul className="space-y-3">
          {lines.map((l) => (
            <li key={l.id} className="flex justify-between gap-3">
              <span>{l.qty} × {l.name}{l.details.map((d) => <span key={d} className="block text-sm text-ink-soft">{d}</span>)}</span>
              <span className="font-bold">{euro(l.price * l.qty)}</span>
            </li>
          ))}
        </ul>
        <dl className="mt-5 space-y-1 border-t-2 border-ink pt-4">
          <div className="flex justify-between"><dt>Sous-total</dt><dd>{euro(subtotal)}</dd></div>
          <div className="flex justify-between"><dt>Livraison · {carrierName}</dt><dd>{shipping === 0 ? "Offerte" : euro(shipping)}</dd></div>
          <div className="flex justify-between pt-2 font-display text-xl font-bold"><dt>Total TTC</dt><dd>{euro(total)}</dd></div>
        </dl>
      </section>

      <div className="grid gap-4 sm:grid-cols-2">
        <section className="rounded-3xl border-2 border-ink bg-white p-5" aria-label="Point relais">
          <p className="font-bold">Livraison en point relais</p>
          <p className="mt-1 whitespace-pre-line">{`${relay.name}\n${relay.address}\n${relay.zip} ${relay.city}`}</p>
          <button type="button" onClick={onEditRelay} className="mt-2 min-h-[44px] underline underline-offset-2">Modifier</button>
        </section>
        <section className="rounded-3xl border-2 border-ink bg-white p-5" aria-label="Coordonnées">
          <p className="font-bold">Vos coordonnées</p>
          <p className="mt-1">{customer.prenom} {customer.nom}<br />{customer.email}<br />{customer.tel}</p>
          <button type="button" onClick={onEditContact} className="mt-2 min-h-[44px] underline underline-offset-2">Modifier</button>
        </section>
      </div>

      <label className="flex min-h-[44px] items-start gap-3">
        <input type="checkbox" required checked={cgv} onChange={(e) => setCgv(e.target.checked)} className="mt-0.5 h-5 w-5 shrink-0 accent-[#3E3560]" />
        <span>J&rsquo;ai lu et j&rsquo;accepte les <Link href="/legal/conditions-generales-de-vente" target="_blank" className="underline">conditions générales de vente</Link>.</span>
      </label>

      {error && <p role="alert" className="font-bold text-red-700">{error}</p>}
      <div className="flex flex-wrap gap-3">
        <button type="button" onClick={onBack} className="btn btn-soft">Retour</button>
        <button type="submit" disabled={!cgv || pending} className="btn flex-1 disabled:cursor-not-allowed disabled:opacity-60 sm:flex-none">
          {pending ? (
            <span className="flex items-center gap-2" role="status">
              {stripeMode ? "Redirection vers le paiement" : "Validation"}
              {[0, 1, 2].map((i) => <span key={i} className="h-2.5 w-2.5 animate-bounce rounded-full bg-ink" style={{ animationDelay: `${i * 0.12}s` }} />)}
            </span>
          ) : (
            "Valider et passer au paiement"
          )}
        </button>
      </div>
      <p className="text-sm text-ink-soft">{stripeMode ? "Vous serez redirigé vers la page de paiement sécurisée Stripe, où le montant ci-dessus est verrouillé." : "Mode démonstration : aucun paiement n’est demandé et rien n’est envoyé."}</p>
    </form>
  );
}

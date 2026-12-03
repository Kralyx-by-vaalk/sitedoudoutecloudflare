"use client";

import Link from "next/link";
import { ShapeArt } from "./Art";
import { useCart } from "./CartProvider";
import CheckoutSteps from "./CheckoutSteps";
import Mascot from "./Mascot";
import { useFreeShipping } from "./ShopSettings";
import { useQuote } from "./useQuote";
import { euro } from "@/lib/catalog";
import { MASCOT } from "@/lib/site";
import { TINT_HEX } from "@/lib/themes";

/** Étape 1 : consultation du panier (quantités, suppression), puis « Commander ». Pas de CGV ici. */
export default function CartPage() {
  const { setQty, remove } = useCart();
  const { lines, subtotal } = useQuote();
  const freeFrom = useFreeShipping();
  const remaining = freeFrom === null ? 0 : Math.max(0, freeFrom - subtotal);
  const progress = freeFrom === null || freeFrom === 0 ? 1 : Math.min(1, subtotal / freeFrom);
  const count = lines.reduce((n, l) => n + l.qty, 0);

  if (lines.length === 0)
    return (
      <div className="mx-auto max-w-md text-center">
        <Mascot mood="wait" className="mx-auto w-44" />
        <p className="mt-4 font-display text-2xl font-bold">Votre panier est vide</p>
        <p className="mt-1 text-ink-soft">{MASCOT.name} attend de voir ce que vous allez choisir.</p>
        <Link href="/collections/tout" className="btn mt-5">Voir la boutique</Link>
      </div>
    );

  return (
    <div>
      <CheckoutSteps current={0} />
      <div className="grid gap-10 md:grid-cols-[1fr_380px]">
        <section aria-label="Articles du panier">
          <ul className="space-y-4">
            {lines.map((l) => (
              <li key={l.id} className="flex gap-4 rounded-3xl border-2 border-ink bg-white p-4">
                <div className="relative flex h-24 w-24 shrink-0 items-center justify-center overflow-hidden rounded-2xl sm:h-28 sm:w-28" style={{ background: TINT_HEX[l.tint] }}>
                  {l.image ? <img src={l.image} alt="" loading="lazy" decoding="async" className="absolute inset-0 h-full w-full object-cover" /> : <ShapeArt shape={l.shape} className="h-16 w-16" />}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex justify-between gap-3">
                    <p className="font-display text-lg font-bold leading-tight">{l.name}</p>
                    <p className="font-display text-lg font-bold">{euro(l.price * l.qty)}</p>
                  </div>
                  {l.details.map((d) => <p key={d} className="text-sm text-ink-soft">{d}</p>)}
                  {l.qty > 1 && <p className="text-sm text-ink-soft">{euro(l.price)} l&rsquo;unité</p>}
                  <div className="mt-2 flex flex-wrap items-center gap-x-4">
                    <div className="flex items-center gap-1 rounded-full border-2 border-ink">
                      <button type="button" className="h-11 w-11 rounded-full text-xl font-bold active:bg-lavender" onClick={() => setQty(l.id, l.qty - 1)} aria-label={`Retirer un ${l.name}`}>−</button>
                      <span className="w-6 text-center font-bold" aria-live="polite">{l.qty}</span>
                      <button type="button" className="h-11 w-11 rounded-full text-xl font-bold active:bg-lavender" onClick={() => setQty(l.id, l.qty + 1)} aria-label={`Ajouter un ${l.name}`}>+</button>
                    </div>
                    <button type="button" className="min-h-[44px] text-sm underline underline-offset-2" onClick={() => remove(l.id)}>Supprimer</button>
                  </div>
                </div>
              </li>
            ))}
          </ul>
          <Link href="/collections/tout" className="mt-5 inline-flex min-h-[44px] items-center underline underline-offset-2">← Continuer mes achats</Link>
        </section>

        <aside className="sticker blob-c h-fit bg-white p-6 md:sticky md:top-24" aria-label="Récapitulatif">
          <h2 className="text-2xl font-bold">Récapitulatif</h2>
          {freeFrom !== null && (
            <div className="mt-4">
              <p className="font-semibold">{remaining > 0 ? `Plus que ${euro(remaining)} pour la livraison offerte` : "La livraison est offerte !"}</p>
              <div className="mt-2 h-4 overflow-hidden rounded-full border-2 border-ink bg-white">
                <div className="h-full origin-left rounded-full bg-rose-deep transition-transform duration-300 ease-out" style={{ transform: `scaleX(${progress})` }} />
              </div>
            </div>
          )}
          <dl className="mt-5 space-y-1 border-t-2 border-ink pt-4">
            <div className="flex justify-between"><dt>Sous-total ({count} article{count > 1 ? "s" : ""})</dt><dd>{euro(subtotal)}</dd></div>
            <div className="flex justify-between"><dt>Livraison</dt><dd className="text-ink-soft">calculée à l&rsquo;étape suivante</dd></div>
          </dl>
          <Link href="/commande" className="btn mt-5 w-full">Commander</Link>
        </aside>
      </div>
    </div>
  );
}

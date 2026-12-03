"use client";

import { AnimatePresence, motion, type Transition } from "motion/react";
import Link from "next/link";
import { useEffect, useRef } from "react";
import { ShapeArt } from "./Art";
import Mascot from "./Mascot";
import { useCart } from "./CartProvider";
import { euro } from "@/lib/catalog";
import { useFreeShipping } from "./ShopSettings";
import { MASCOT, SITE } from "@/lib/site";
import { TINT_HEX } from "@/lib/themes";

const SLIDE: Transition = { duration: 0.28, ease: [0.32, 0.72, 0, 1] };

export default function CartDrawer() {
  const { open, setOpen, lines, subtotal, setQty, remove } = useCart();
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [open, setOpen]);

  const freeFrom = useFreeShipping();
  const remaining = freeFrom === null ? 0 : Math.max(0, freeFrom - subtotal);
  const progress = freeFrom === null || freeFrom === 0 ? 1 : Math.min(1, subtotal / freeFrom);

  return (
    <AnimatePresence>
      {open && (
        <>
          <motion.div className="fixed inset-0 z-[70] bg-ink/40" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }} onClick={() => setOpen(false)} aria-hidden="true" />
          <motion.aside
            role="dialog" aria-modal="true" aria-label="Votre panier"
            className="fixed inset-y-0 right-0 z-[80] flex w-full max-w-md flex-col border-l-[3px] border-ink bg-page will-change-transform"
            initial={{ x: "100%" }} animate={{ x: 0 }} exit={{ x: "100%" }} transition={SLIDE}
          >
            <div className="flex items-center justify-between border-b-[3px] border-ink bg-butter px-5 py-4">
              <h2 className="text-2xl font-bold">Mon panier</h2>
              <button ref={closeRef} onClick={() => setOpen(false)} className="flex h-11 w-11 items-center justify-center rounded-full bg-white text-xl font-bold" aria-label="Fermer le panier">×</button>
            </div>

            {freeFrom !== null && (
              <div className="border-b-2 border-ink/15 px-5 py-4">
                <p className="font-semibold">{remaining > 0 ? `Plus que ${euro(remaining)} pour la livraison offerte` : "La livraison est offerte !"}</p>
                <div className="mt-2 h-4 overflow-hidden rounded-full border-2 border-ink bg-white">
                  <div className="h-full origin-left rounded-full bg-rose-deep transition-transform duration-300 ease-out" style={{ transform: `scaleX(${progress})` }} />
                </div>
              </div>
            )}

            <div className="flex-1 overflow-y-auto overscroll-contain px-5 py-4">
              {lines.length === 0 ? (
                <div className="mt-10 text-center">
                  <Mascot mood="wait" className="mx-auto w-40" />
                  <p className="mt-4 font-display text-xl font-bold">Le panier est vide</p>
                  <p className="mt-1 text-ink-soft">{MASCOT.name} attend de voir ce que vous allez choisir.</p>
                  <Link href="/collections/tout" onClick={() => setOpen(false)} className="btn mt-5">Voir la boutique</Link>
                </div>
              ) : (
                <ul className="space-y-4">
                  <AnimatePresence initial={false}>
                    {lines.map((l) => (
                      <motion.li key={l.id} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, x: 40 }} transition={{ duration: 0.18 }} className="flex gap-3 rounded-3xl border-2 border-ink bg-white p-3">
                        <div className="relative flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-2xl" style={{ background: TINT_HEX[l.tint] }}>
                          {l.image ? <img src={l.image} alt="" loading="lazy" decoding="async" className="absolute inset-0 h-full w-full object-cover" /> : <ShapeArt shape={l.shape} className="h-14 w-14" />}
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="font-display font-bold leading-tight">{l.name}</p>
                          {l.details.map((d) => <p key={d} className="text-sm text-ink-soft">{d}</p>)}
                          <div className="mt-2 flex items-center justify-between">
                            <div className="flex items-center gap-1 rounded-full border-2 border-ink">
                              <button className="h-11 w-11 text-xl font-bold active:bg-lavender rounded-full" onClick={() => setQty(l.id, l.qty - 1)} aria-label={`Retirer un ${l.name}`}>−</button>
                              <span className="w-6 text-center font-bold" aria-live="polite">{l.qty}</span>
                              <button className="h-11 w-11 text-xl font-bold active:bg-lavender rounded-full" onClick={() => setQty(l.id, l.qty + 1)} aria-label={`Ajouter un ${l.name}`}>+</button>
                            </div>
                            <p className="font-display font-bold">{euro(l.price * l.qty)}</p>
                          </div>
                          <button className="mt-1 min-h-[44px] text-sm underline underline-offset-2" onClick={() => remove(l.id)}>Supprimer</button>
                        </div>
                      </motion.li>
                    ))}
                  </AnimatePresence>
                </ul>
              )}
            </div>

            {lines.length > 0 && (
              <div className="border-t-[3px] border-ink bg-white px-5 pt-4" style={{ paddingBottom: "max(1rem, env(safe-area-inset-bottom))" }}>
                <p className="flex justify-between font-display text-xl font-bold"><span>Sous-total</span><span>{euro(subtotal)}</span></p>
                <p className="text-sm text-ink-soft">Frais de livraison calculés à la commande.</p>
                <Link href="/panier" onClick={() => setOpen(false)} className="btn mt-3 w-full">Voir mon panier</Link>
              </div>
            )}
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  );
}

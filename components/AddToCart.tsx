"use client";

import { AnimatePresence, motion, useInView, type Transition } from "motion/react";
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { useCart } from "./CartProvider";
import { euro, hasFormat, isPerso, type Item, mainImage } from "@/lib/catalog";
import { useShopSettings } from "./ShopSettings";

// Le prénom saisi ici apparaît aussi sur la couverture du livret feuilletable.
const SLIDE: Transition = { duration: 0.25, ease: [0.32, 0.72, 0, 1] };
const PrenomCtx = createContext<{ prenom: string; setPrenom: (v: string) => void }>({ prenom: "", setPrenom: () => {} });
export const usePrenom = () => useContext(PrenomCtx);
export function PrenomProvider({ children }: { children: ReactNode }) {
  const [prenom, setPrenom] = useState("");
  return <PrenomCtx.Provider value={{ prenom, setPrenom }}>{children}</PrenomCtx.Provider>;
}

export default function AddToCart({ p }: { p: Item }) {
  const { add, setOpen } = useCart();
  const { prenom, setPrenom } = usePrenom();
  const settings = useShopSettings();
  const [qty, setQty] = useState(1);
  const [pret, setPret] = useState(false);
  const [done, setDone] = useState(false);
  const mainBtn = useRef<HTMLDivElement>(null);
  const inView = useInView(mainBtn);

  const unit = p.from + (pret ? settings.readyToUseExtra : 0);
  const stickyOn = !inView;

  // Indique au bouton « remonter » de se décaler quand la barre collée est affichée.
  useEffect(() => {
    document.body.toggleAttribute("data-cta", stickyOn);
    return () => document.body.removeAttribute("data-cta");
  }, [stickyOn]);

  const submit = () => {
    const details: string[] = [];
    if (isPerso(p)) details.push(`Prénom : ${prenom.trim() || "sans prénom"}`);
    if (hasFormat(p)) details.push(pret ? "Prêt à l'emploi" : "Standard (à découper et scratcher)");
    add({ slug: p.slug, name: p.name, price: unit, tint: p.tint, shape: p.shape, image: mainImage(p), details }, qty);
    setDone(true);
    setOpen(true);
    setTimeout(() => setDone(false), 1800);
  };

  return (
    <div className="mt-6 space-y-5">
      {isPerso(p) && (
        <div>
          <label htmlFor="prenom" className="mb-1 block font-bold">Prénom sur la couverture</label>
          <input id="prenom" className="field max-w-xs" enterKeyHint="done" maxLength={14} value={prenom} onChange={(e) => setPrenom(e.target.value)} placeholder="Laissez vide pour sans prénom" autoComplete="off" />
        </div>
      )}
      {hasFormat(p) && (
        <fieldset>
          <legend className="mb-2 font-bold">Format</legend>
          <div className="flex flex-wrap gap-2">
            <button type="button" className="chip" aria-pressed={!pret} onClick={() => setPret(false)}>Standard</button>
            <button type="button" className="chip" aria-pressed={pret} onClick={() => setPret(true)}>Prêt à l&rsquo;emploi +{settings.readyToUseExtra} €</button>
          </div>
          <p className="mt-2 text-sm text-ink-soft">{pret ? "Pièces déjà découpées, plastifiées et scratchées." : "Pages plastifiées, à découper et scratcher vous-même."}</p>
        </fieldset>
      )}
      <div ref={mainBtn} className="flex flex-wrap items-center gap-4">
        <div className="flex items-center rounded-full border-[2.5px] border-ink bg-white">
          <button type="button" className="h-12 w-12 rounded-full text-xl font-bold active:bg-lavender" onClick={() => setQty((q) => Math.max(1, q - 1))} aria-label="Moins">−</button>
          <span className="w-8 text-center text-lg font-bold" aria-live="polite">{qty}</span>
          <button type="button" className="h-12 w-12 rounded-full text-xl font-bold active:bg-lavender" onClick={() => setQty((q) => q + 1)} aria-label="Plus">+</button>
        </div>
        <motion.button type="button" onClick={submit} whileTap={{ scale: 0.92 }} animate={done ? { rotate: [0, -4, 4, 0], scale: [1, 1.08, 1] } : {}} className="btn flex-1 sm:flex-none">
          {done ? "Ajouté au panier !" : `Ajouter au panier · ${euro(unit * qty)}`}
        </motion.button>
      </div>

      {/* Barre collée en bas sur mobile, tant que le bouton principal n'est pas visible */}
      <AnimatePresence>
        {stickyOn && (
          <motion.div
            className="fixed inset-x-0 bottom-0 z-40 flex items-center gap-3 border-t-[3px] border-ink bg-white px-4 pt-3 md:hidden"
            style={{ paddingBottom: "max(0.75rem, env(safe-area-inset-bottom))" }}
            initial={{ y: "100%" }} animate={{ y: 0 }} exit={{ y: "100%" }} transition={SLIDE}
          >
            <div className="min-w-0 flex-1">
              <p className="truncate font-display font-bold leading-tight">{p.name}</p>
              <p className="font-display text-lg font-bold">{euro(unit * qty)}</p>
            </div>
            <motion.button type="button" onClick={submit} whileTap={{ scale: 0.92 }} className="btn !min-h-[48px] !px-5 shrink-0">
              {done ? "Ajouté !" : "Ajouter au panier"}
            </motion.button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

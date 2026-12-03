"use client";

import { motion } from "motion/react";
import { useEffect, useRef, useState, type ReactNode } from "react";

export type FlipPage = { key: string; bg?: string; node: ReactNode };

const HINGE = { transformOrigin: "left center", transformPerspective: 1400 } as const;

/** Cahier à spirale : on tourne les pages au glissement, aux flèches ou au clavier. */
export default function Flipbook({ pages, hint = "Faites glisser pour feuilleter." }: { pages: FlipPage[]; hint?: string }) {
  const [index, setIndex] = useState(0); // nombre de pages déjà tournées
  const box = useRef<HTMLDivElement>(null);
  const n = pages.length;
  const at = Math.min(index, n - 1);

  const next = () => setIndex((i) => Math.min(n - 1, i + 1));
  const prev = () => setIndex((i) => Math.max(0, i - 1));

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const key = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight") setIndex((i) => Math.min(n - 1, i + 1));
      if (e.key === "ArrowLeft") setIndex((i) => Math.max(0, i - 1));
    };
    el.addEventListener("keydown", key);
    return () => el.removeEventListener("keydown", key);
  }, [n]);

  return (
    <div ref={box} tabIndex={0} role="group" aria-roledescription="carrousel" aria-label="Aperçu du livret, flèches gauche et droite pour tourner les pages" className="rounded-[32px] outline-offset-4">
      <div className="relative mx-auto aspect-[3/4] w-full max-w-[400px]" style={{ perspective: 1400 }}>
        {pages.map((p, i) => {
          const turned = i < at;
          // Seules les pages proches de la page courante sont dessinées : bien moins de calques à composer sur mobile.
          const near = i >= at - 1 && i <= at + 2;
          return (
            <motion.div
              key={p.key}
              className="sticker absolute inset-0 overflow-hidden rounded-[28px]"
              style={{ ...HINGE, background: p.bg ?? "#fff", zIndex: n - i, pointerEvents: turned ? "none" : "auto", visibility: near ? "visible" : "hidden" }}
              animate={{ rotateY: turned ? -115 : 0, opacity: turned ? 0 : 1, x: turned ? -10 : 0 }}
              transition={{ rotateY: { type: "spring", stiffness: 170, damping: 24 }, opacity: { duration: 0.2, delay: turned ? 0.1 : 0 }, x: { duration: 0.25 } }}
              drag={i === at ? "x" : false} dragConstraints={{ left: 0, right: 0 }} dragElastic={0.25} dragSnapToOrigin
              onDragEnd={(_, info) => { if (info.offset.x < -40 || info.velocity.x < -400) next(); else if (info.offset.x > 40 || info.velocity.x > 400) prev(); }}
              aria-hidden={i !== at || undefined}
            >
              <div className="absolute bottom-0 left-0 top-0 z-10 flex w-8 flex-col justify-evenly bg-black/5" aria-hidden="true">
                {[0, 1, 2, 3, 4].map((k) => <span key={k} className="mx-auto block h-3.5 w-3.5 rounded-full border-[2.5px] border-ink bg-page" />)}
              </div>
              <div className="h-full pl-3">{p.node}</div>
            </motion.div>
          );
        })}
      </div>

      <div className="mt-5 flex items-center justify-center gap-4">
        <button type="button" onClick={prev} disabled={at === 0} className="chip !min-h-[48px] !min-w-[56px] !px-5 text-xl disabled:opacity-40" aria-label="Page précédente">←</button>
        <p className="min-w-24 text-center text-sm font-bold" aria-live="polite">Page {at + 1} sur {n}</p>
        <button type="button" onClick={next} disabled={at === n - 1} className="chip !min-h-[48px] !min-w-[56px] !px-5 text-xl disabled:opacity-40" aria-label="Page suivante">→</button>
      </div>
      <p className="mt-2 text-center text-sm text-ink-soft">{hint}</p>
    </div>
  );
}

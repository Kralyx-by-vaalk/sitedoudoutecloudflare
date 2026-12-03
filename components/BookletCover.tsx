"use client";

import { AnimatePresence, motion } from "motion/react";
import type { ReactNode } from "react";
import { ShapeArt } from "./Art";
import { TINT_HEX, themeByKey } from "@/lib/themes";

/** Couverture de livret. `nameSlot` permet de mettre un champ de saisie à la place du prénom. */
export default function BookletCover({ name, themeKey, showName = true, nameSlot, className = "" }: { name: string; themeKey: string; showName?: boolean; nameSlot?: ReactNode; className?: string }) {
  const theme = themeByKey(themeKey);
  const label = showName ? name.trim() || "Son prénom" : "";
  const size = label.length > 9 ? "text-2xl" : label.length > 6 ? "text-3xl" : "text-4xl";
  return (
    <div
      className={`sticker relative flex aspect-[3/4] w-full max-w-[290px] flex-col items-center justify-between rounded-[28px] px-6 pb-7 pt-12 text-center transition-colors duration-500 ${className}`}
      style={{ background: TINT_HEX[theme.tint] }}
      {...(nameSlot ? {} : { role: "img", "aria-label": `Couverture du livret de ${label}, univers ${theme.label}` })}
    >
      <div className="absolute left-3 top-6 flex flex-col gap-4" aria-hidden="true">
        {[0, 1, 2, 3].map((i) => <span key={i} className="block h-3.5 w-3.5 rounded-full border-[2.5px] border-ink bg-page" />)}
      </div>
      <p className="font-display text-base font-semibold text-ink-soft">Le livret de</p>
      <div className="relative h-32 w-32">
        <AnimatePresence mode="popLayout">
          <motion.div key={theme.key} className="absolute inset-0" initial={{ scale: 0, rotate: -40 }} animate={{ scale: 1, rotate: -6 }} exit={{ scale: 0, rotate: 40 }} transition={{ type: "spring", stiffness: 260, damping: 14 }}>
            <ShapeArt shape={theme.shape} className="h-full w-full" />
          </motion.div>
        </AnimatePresence>
      </div>
      {nameSlot ?? <p className={`font-display font-bold leading-tight ${size} break-words`}>{label}</p>}
      <p className="font-display text-sm font-semibold text-ink-soft">{theme.label}</p>
    </div>
  );
}

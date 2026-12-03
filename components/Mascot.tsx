"use client";

import { AnimatePresence, motion, useMotionValue, useSpring } from "motion/react";
import { useEffect } from "react";

export type Mood = "happy" | "oops" | "party" | "wow" | "wait" | "sleep";

const INK = "#3E3560";

/** Le nuage de la marque. Sur ordinateur, ses yeux suivent le pointeur ; l'humeur change sa bouche et ses yeux.
 *  Le mouvement perpétuel est en CSS (compositeur) : aucune animation JavaScript tournant en boucle. */
export default function Mascot({ className = "", mood = "happy" }: { className?: string; mood?: Mood }) {
  const mx = useMotionValue(0);
  const my = useMotionValue(0);
  const x = useSpring(mx, { stiffness: 180, damping: 16 });
  const y = useSpring(my, { stiffness: 180, damping: 16 });

  useEffect(() => {
    // Pas de suivi du doigt sur écran tactile : rien à écouter, rien à calculer.
    if (!window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;
    let raf = 0;
    let px = 0;
    let py = 0;
    const apply = () => {
      raf = 0;
      mx.set((px / window.innerWidth - 0.5) * 9);
      my.set((py / window.innerHeight - 0.5) * 6);
    };
    const move = (e: PointerEvent) => {
      px = e.clientX;
      py = e.clientY;
      if (!raf) raf = requestAnimationFrame(apply);
    };
    window.addEventListener("pointermove", move, { passive: true });
    return () => {
      window.removeEventListener("pointermove", move);
      if (raf) cancelAnimationFrame(raf);
    };
  }, [mx, my]);

  const motionClass = mood === "party" ? "mascot-party" : mood === "oops" ? "mascot-oops" : mood === "sleep" ? "mascot-sleep" : "mascot-happy";

  const closedEyes = mood === "party" || mood === "sleep";
  return (
    <svg viewBox="0 -20 200 130" aria-hidden="true" className={`mascot ${motionClass} ${className}`} style={{ overflow: "visible" }}>
      {mood === "party" && (
        <g>
          <path d="M84 24 100-18 116 24Z" fill="#F7A8C6" stroke={INK} strokeWidth="3.5" strokeLinejoin="round" />
          <circle cx="100" cy="-20" r="6" fill="#FFE27A" stroke={INK} strokeWidth="3" />
        </g>
      )}
      <path d="M30 92C6 92 4 58 30 56 30 30 64 22 80 42 90 16 132 16 138 46 166 36 190 60 174 82 172 90 166 92 160 92Z" fill="#fff" stroke={INK} strokeWidth="3.5" strokeLinejoin="round" />
      {closedEyes ? (
        <g fill="none" stroke={INK} strokeWidth="3.5" strokeLinecap="round">
          <path d="M80 64q6-8 12 0" /><path d="M110 64q6-8 12 0" />
        </g>
      ) : (
        <motion.g style={{ x, y }}>
          <g className="blink">
            <circle cx="86" cy="62" r={mood === "wow" ? 6.5 : 5} fill={INK} />
            <circle cx="116" cy="62" r={mood === "wow" ? 6.5 : 5} fill={INK} />
          </g>
        </motion.g>
      )}
      {mood === "oops" && <path d="M78 50q8-6 16-2M108 48q8-4 16 2" fill="none" stroke={INK} strokeWidth="3" strokeLinecap="round" />}
      <circle cx="74" cy="74" r="6.5" fill="#F7A8C6" opacity=".7" />
      <circle cx="128" cy="74" r="6.5" fill="#F7A8C6" opacity=".7" />
      {mood === "happy" && <path d="M93 73q8 9 16 0" fill="none" stroke={INK} strokeWidth="3.5" strokeLinecap="round" />}
      {mood === "party" && <path d="M90 72q11 15 22 0Z" fill="#F7A8C6" stroke={INK} strokeWidth="3.5" strokeLinejoin="round" />}
      {mood === "wow" && <ellipse cx="101" cy="78" rx="6" ry="7.5" fill="#fff" stroke={INK} strokeWidth="3.5" />}
      {mood === "wait" && <path d="M94 78h14" fill="none" stroke={INK} strokeWidth="3.5" strokeLinecap="round" />}
      {mood === "oops" && <path d="M92 80q9-9 18 0" fill="none" stroke={INK} strokeWidth="3.5" strokeLinecap="round" />}
      {mood === "sleep" && (
        <g>
          <path d="M96 76q5 5 10 0" fill="none" stroke={INK} strokeWidth="3" strokeLinecap="round" />
          <text x="150" y="30" fontSize="22" fontWeight="700" fill={INK} fontFamily="var(--font-display), sans-serif">z</text>
          <text x="164" y="12" fontSize="16" fontWeight="700" fill={INK} fontFamily="var(--font-display), sans-serif">z</text>
        </g>
      )}
    </svg>
  );
}

/** Mascotte avec une bulle de dialogue qui change de texte en douceur. */
export function MascotBubble({ say, mood = "happy", className = "" }: { say: string; mood?: Mood; className?: string }) {
  return (
    <div className={`flex items-end gap-2 ${className}`}>
      <Mascot mood={mood} className="w-24 shrink-0 md:w-28" />
      <div aria-live="polite" className="relative mb-3 min-h-[3.25rem] flex-1">
        <AnimatePresence mode="wait">
          <motion.p
            key={say}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16, ease: "easeOut" }}
            className="sticker relative inline-block rounded-2xl bg-white px-4 py-2 font-display text-lg font-semibold leading-snug"
          >
            {say}
          </motion.p>
        </AnimatePresence>
      </div>
    </div>
  );
}

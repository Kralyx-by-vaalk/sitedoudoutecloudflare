"use client";

import { motion, useMotionValueEvent, useScroll } from "motion/react";
import { useState } from "react";

/** Bouton rond qui apparaît après un peu de scroll ; l'anneau montre l'avancement dans la page. */
export default function BackToTop() {
  const { scrollY, scrollYProgress } = useScroll();
  const [show, setShow] = useState(false);
  useMotionValueEvent(scrollY, "change", (y) => setShow(y > 500));

  const up = () => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    window.scrollTo({ top: 0, behavior: reduce ? "auto" : "smooth" });
    document.getElementById("contenu")?.focus({ preventScroll: true });
  };

  return (
    <button
      type="button"
      onClick={up}
      aria-label="Remonter en haut de la page"
      aria-hidden={!show || undefined}
      tabIndex={show ? 0 : -1}
      className={`back-to-top fixed bottom-5 right-5 z-40 flex h-14 w-14 items-center justify-center rounded-full border-[2.5px] border-ink bg-white shadow-[3px_3px_0_#3E3560] transition-[opacity,transform] duration-200 active:scale-90 md:bottom-8 md:right-8 ${show ? "translate-y-0 opacity-100" : "pointer-events-none translate-y-6 opacity-0"}`}
    >
      <svg viewBox="0 0 48 48" className="absolute inset-0 h-full w-full -rotate-90" aria-hidden="true">
        <motion.circle cx="24" cy="24" r="20" fill="none" stroke="#FF70B8" strokeWidth="3.5" strokeLinecap="round" style={{ pathLength: scrollYProgress }} />
      </svg>
      <svg viewBox="0 0 24 24" className="relative h-6 w-6" fill="none" stroke="#3E3560" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M12 19V5M5 12l7-7 7 7" />
      </svg>
    </button>
  );
}

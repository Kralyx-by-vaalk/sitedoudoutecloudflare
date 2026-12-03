"use client";

import { useEffect, useRef, type CSSProperties, type ReactNode } from "react";

// Un seul observateur partagé par tous les blocs de la page : bien plus léger qu'une animation JS par bloc.
let io: IntersectionObserver | null = null;
function observer() {
  if (!io) {
    io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting) {
            e.target.classList.add("is-in");
            io?.unobserve(e.target);
          }
        }
      },
      { rootMargin: "0px 0px -6% 0px" },
    );
  }
  return io;
}

/** Apparition douce quand l'élément entre dans l'écran (transition CSS : opacity + transform uniquement). */
export default function Reveal({ children, delay = 0, className = "", from = "up" }: { children: ReactNode; delay?: number; className?: string; from?: "up" | "pop" }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (typeof IntersectionObserver === "undefined") {
      el.classList.add("is-in");
      return;
    }
    const o = observer();
    o.observe(el);
    return () => o.unobserve(el);
  }, []);
  return (
    <div ref={ref} className={`reveal ${from === "pop" ? "reveal-pop" : ""} ${className}`} style={{ "--d": `${delay}s` } as CSSProperties}>
      {children}
    </div>
  );
}

"use client";

import { motion, useReducedMotion } from "motion/react";
import { useEffect, useState } from "react";

const COLORS = ["#FF70B8", "#AEC6FF", "#9DE49A", "#FFD5B8", "#FFE27A", "#E0D8FA"];

type Piece = { id: number; left: number; size: number; color: string; round: boolean; delay: number; duration: number; drift: number; spin: number };

/** Pluie de confettis, une seule fois. Rien n'est affiché si le visiteur préfère moins d'animations.
 *  Les pièces sont créées côté navigateur (pas de décalage avec le serveur) et moins nombreuses sur mobile. */
export default function Confetti({ count = 46 }: { count?: number }) {
  const reduce = useReducedMotion();
  const [pieces, setPieces] = useState<Piece[]>([]);

  useEffect(() => {
    const n = window.innerWidth < 768 ? Math.min(count, 20) : count;
    setPieces(
      Array.from({ length: n }, (_, i) => ({
        id: i,
        left: Math.random() * 100,
        size: 8 + Math.random() * 10,
        color: COLORS[i % COLORS.length],
        round: Math.random() > 0.5,
        delay: Math.random() * 0.9,
        duration: 2.4 + Math.random() * 1.8,
        drift: (Math.random() - 0.5) * 160,
        spin: (Math.random() - 0.5) * 900,
      })),
    );
    const t = setTimeout(() => setPieces([]), 5200);
    return () => clearTimeout(t);
  }, [count]);

  if (reduce || pieces.length === 0) return null;
  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-[95] overflow-hidden">
      {pieces.map((p) => (
        <motion.span
          key={p.id}
          className="absolute top-0 block border-2 border-ink/70 will-change-transform"
          style={{ left: `${p.left}%`, width: p.size, height: p.round ? p.size : p.size * 0.5, background: p.color, borderRadius: p.round ? "50%" : 3 }}
          initial={{ y: -40, x: 0, rotate: 0, opacity: 1 }}
          animate={{ y: "105vh", x: p.drift, rotate: p.spin, opacity: [1, 1, 0] }}
          transition={{ duration: p.duration, delay: p.delay, ease: "easeIn" }}
        />
      ))}
    </div>
  );
}

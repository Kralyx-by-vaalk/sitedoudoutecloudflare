"use client";

import { motion, useScroll, useTransform } from "motion/react";

/** Barre fine en haut de page : se remplit au fil du scroll. Sans ressort ni ombre : une simple mise à l'échelle. */
export default function ScrollProgress() {
  const { scrollYProgress } = useScroll();
  const opacity = useTransform(scrollYProgress, [0, 0.015], [0, 1]);
  return (
    <motion.div
      aria-hidden="true"
      className="pointer-events-none fixed inset-x-0 top-0 z-[100] h-[4px] origin-left rounded-r-full will-change-transform"
      style={{ scaleX: scrollYProgress, opacity, background: "linear-gradient(90deg,#FF70B8,#AEC6FF 55%,#9DE49A)" }}
    />
  );
}

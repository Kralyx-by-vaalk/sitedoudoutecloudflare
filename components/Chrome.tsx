"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

/** Masque l'habillage de la boutique (annonce, en-tête, pied de page) sur /admin. */
export default function Chrome({ children }: { children: ReactNode }) {
  const path = usePathname();
  if (path === "/admin" || path.startsWith("/admin/")) return null;
  return <>{children}</>;
}

"use client";

import { useEffect, type ReactNode } from "react";
import type { OrderStatus } from "@/lib/orders";
import type { ReqStatus } from "@/lib/support-types";

export const dateFr = (iso: string | null | undefined, long = false) =>
  iso ? new Date(iso).toLocaleDateString("fr-FR", long ? { day: "numeric", month: "long", year: "numeric" } : { day: "numeric", month: "short", year: "numeric" }) : "";

export const ORDER_LABEL: Record<OrderStatus, { label: string; pill: string }> = {
  pending: { label: "En attente de paiement", pill: "bg-white" },
  paid: { label: "Commande reçue", pill: "bg-rose-deep" },
  preparing: { label: "En préparation", pill: "bg-butter" },
  shipped: { label: "Expédiée", pill: "bg-sky" },
  delivered: { label: "Livrée", pill: "bg-mint" },
  cancelled: { label: "Annulée", pill: "bg-white" },
  refunded: { label: "Remboursée", pill: "bg-lavender" },
};
export const REQ_PILL: Record<ReqStatus, string> = { new: "bg-rose-deep", in_progress: "bg-butter", resolved: "bg-mint", rejected: "bg-lavender" };

export function Pill({ cls, children }: { cls: string; children: ReactNode }) {
  return <span className={`inline-block rounded-full border-2 border-ink px-3 py-0.5 text-sm font-bold ${cls}`}>{children}</span>;
}

/** Fenêtre centrée (plein écran sur téléphone). Échap ou clic à côté pour fermer. */
export function Modal({ title, onClose, children, busy }: { title: ReactNode; onClose: () => void; children: ReactNode; busy?: boolean }) {
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === "Escape" && !busy && onClose();
    window.addEventListener("keydown", k);
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", k);
      document.body.style.overflow = "";
    };
  }, [onClose, busy]);
  return (
    <div className="fixed inset-0 z-[80] flex items-end justify-center bg-ink/50 p-0 sm:items-center sm:p-4" onClick={() => !busy && onClose()}>
      {/* Le cadre (trait) est sur l'enveloppe fixe ; seul l'intérieur défile : le contenu ne passe plus sous le trait. */}
      <div role="dialog" aria-modal="true" className="sticker flex max-h-[94vh] w-full max-w-xl flex-col overflow-hidden rounded-t-[28px] bg-white sm:rounded-[28px]" onClick={(e) => e.stopPropagation()}>
        <div className="overflow-y-auto overscroll-contain p-5 sm:p-6">
          <div className="mb-4 flex items-start justify-between gap-3">
            <h2 className="text-2xl font-bold">{title}</h2>
            <button type="button" className="-mr-2 -mt-1 min-h-[44px] min-w-[44px] text-xl font-bold" onClick={onClose} disabled={busy} aria-label="Fermer">✕</button>
          </div>
          {children}
        </div>
      </div>
    </div>
  );
}

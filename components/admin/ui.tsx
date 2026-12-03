"use client";

import { useEffect } from "react";
import type { ReactNode } from "react";

// Petits blocs de formulaire partagés par les écrans de l'admin.
export function Section({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) {
  return (
    <section className="sticker rounded-[28px] bg-white p-5 md:p-6">
      <h2 className="text-xl font-bold">{title}</h2>
      {hint && <p className="mt-1 text-sm text-ink-soft">{hint}</p>}
      <div className="mt-4 space-y-4">{children}</div>
    </section>
  );
}

export function Label({ htmlFor, children, hint }: { htmlFor?: string; children: ReactNode; hint?: string }) {
  return (
    <label htmlFor={htmlFor} className="mb-1 block font-bold">
      {children}
      {hint && <span className="ml-2 text-sm font-normal text-ink-soft">{hint}</span>}
    </label>
  );
}

export function Check({ checked, onChange, title, hint }: { checked: boolean; onChange: (v: boolean) => void; title: string; hint: string }) {
  return (
    <label className="flex cursor-pointer items-start gap-3 rounded-2xl p-1">
      <input type="checkbox" className="mt-1 h-6 w-6 shrink-0 accent-[#3E3560]" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span>
        <span className="block font-bold leading-tight">{title}</span>
        <span className="text-sm text-ink-soft">{hint}</span>
      </span>
    </label>
  );
}


/** Panneau latéral (plein écran sur mobile). Se ferme avec Échap ou en cliquant à côté. */
export function Drawer({ title, subtitle, onClose, footer, children }: { title: ReactNode; subtitle?: ReactNode; onClose: () => void; footer?: ReactNode; children: ReactNode }) {
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", k);
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", k);
      document.body.style.overflow = "";
    };
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-ink/40 sm:items-stretch sm:justify-end" onClick={onClose}>
      <div role="dialog" aria-modal="true" className="flex max-h-[92vh] w-full flex-col overflow-hidden rounded-t-[24px] bg-page sm:max-h-none sm:max-w-xl sm:rounded-none sm:rounded-l-[24px]" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-start justify-between gap-3 border-b border-ink/10 bg-white px-5 py-4">
          <div className="min-w-0">
            <h2 className="truncate text-xl font-bold">{title}</h2>
            {subtitle && <div className="mt-1 text-sm text-ink-soft">{subtitle}</div>}
          </div>
          <button type="button" className="-mr-2 min-h-[44px] min-w-[44px] text-xl font-bold" onClick={onClose} aria-label="Fermer">✕</button>
        </div>
        <div className="flex-1 space-y-4 overflow-y-auto px-5 py-5">{children}</div>
        {footer && <div className="flex flex-wrap gap-3 border-t border-ink/10 bg-white px-5 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">{footer}</div>}
      </div>
    </div>
  );
}

/** Petit bloc d'information dans un panneau. */
export function Card({ title, hint, action, children }: { title?: string; hint?: string; action?: ReactNode; children: ReactNode }) {
  return (
    <section className="rounded-2xl border border-ink/10 bg-white p-4">
      {(title || action) && (
        <div className="mb-2 flex items-center justify-between gap-3">
          <h3 className="font-bold">{title}</h3>
          {action}
        </div>
      )}
      {hint && <p className="mb-2 text-sm text-ink-soft">{hint}</p>}
      {children}
    </section>
  );
}

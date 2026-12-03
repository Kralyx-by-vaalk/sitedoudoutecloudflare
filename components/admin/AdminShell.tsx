"use client";

import Link from "next/link";
import { useState, type ReactNode } from "react";
import { SITE } from "@/lib/site";

export type Tab = "accueil" | "commandes" | "clients" | "demandes" | "stripe" | "articles" | "livrets" | "livraison" | "emails" | "reglages";

const P = { fill: "none", stroke: "currentColor", strokeWidth: 1.9, strokeLinecap: "round", strokeLinejoin: "round" } as const;
const ICONS: Record<Tab | "site" | "out" | "more", ReactNode> = {
  accueil: <><path d="M4 19V5" /><path d="M4 19h16" /><path d="M8 15v-4" /><path d="M12 15V8" /><path d="M16 15v-6" /></>,
  commandes: <><path d="M21 8 12 3 3 8l9 5 9-5Z" /><path d="M3 8v8l9 5 9-5V8" /><path d="M12 13v8" /></>,
  clients: <><circle cx="9" cy="8" r="3.5" /><path d="M2.5 20c.6-3.6 3.2-5.5 6.5-5.5s5.9 1.9 6.5 5.5" /><path d="M16 4.7a3.5 3.5 0 0 1 0 6.6" /><path d="M18 14.8c1.9.7 3.1 2.4 3.5 5.2" /></>,
  demandes: <><path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12Z" /></>,
  emails: <><rect x="3" y="5" width="18" height="14" rx="2" /><path d="m3 7 9 6 9-6" /></>,
  stripe: <><rect x="3" y="6" width="18" height="13" rx="2" /><path d="M3 10.5h18" /><path d="M7 15h3" /></>,
  articles: <><path d="M20.6 13.4 13.4 20.6a2 2 0 0 1-2.8 0L3 13V3h10l7.6 7.6a2 2 0 0 1 0 2.8Z" /><circle cx="7.5" cy="7.5" r="1.2" /></>,
  livrets: <><path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v16H6.5A2.5 2.5 0 0 0 4 21.5v-16Z" /><path d="M4 21.5A2.5 2.5 0 0 1 6.5 19H20" /></>,
  livraison: <><path d="M2 6h12v10H2z" /><path d="M14 9h4l3 3v4h-7" /><circle cx="6.5" cy="17.5" r="1.8" /><circle cx="17.5" cy="17.5" r="1.8" /></>,
  reglages: <><circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.9l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.9-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.9.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.9 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.9l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.9.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.9-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.9V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1Z" /></>,
  site: <><path d="M14 4h6v6" /><path d="M10 14 20 4" /><path d="M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5" /></>,
  out: <><path d="M9 21H5a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h4" /><path d="m16 17 5-5-5-5" /><path d="M21 12H9" /></>,
  more: <><circle cx="5" cy="12" r="1.2" /><circle cx="12" cy="12" r="1.2" /><circle cx="19" cy="12" r="1.2" /></>,
};
const Icon = ({ name }: { name: keyof typeof ICONS }) => <svg viewBox="0 0 24 24" className="h-[22px] w-[22px] shrink-0" aria-hidden="true" {...P}>{ICONS[name]}</svg>;

const MAIN: { k: Tab; label: string }[] = [
  { k: "accueil", label: "Tableau de bord" },
  { k: "commandes", label: "Commandes" },
  { k: "demandes", label: "Demandes" },
  { k: "clients", label: "Clients" },
  { k: "stripe", label: "Encaissements" },
];
const SHOP: { k: Tab; label: string }[] = [
  { k: "articles", label: "Articles" },
  { k: "livrets", label: "Livrets" },
  { k: "livraison", label: "Livraison" },
  { k: "emails", label: "E-mails" },
  { k: "reglages", label: "Réglages" },
];
export const TITLES: Record<Tab, string> = { accueil: "Tableau de bord", commandes: "Commandes", clients: "Clients", demandes: "Demandes", emails: "E-mails", stripe: "Encaissements", articles: "Articles", livrets: "Livrets", livraison: "Livraison", reglages: "Réglages" };

/** Cadre du panneau : menu à gauche sur ordinateur, barre en bas sur téléphone. */
export default function AdminShell({ tab, onTab, newOrders, newRequests, onLogout, children }: { tab: Tab; onTab: (t: Tab) => void; newOrders: number; newRequests: number; onLogout: () => void; children: ReactNode }) {
  const [more, setMore] = useState(false);
  const go = (t: Tab) => { setMore(false); onTab(t); window.scrollTo({ top: 0 }); };

  const item = (t: { k: Tab; label: string }) => (
    <button key={t.k} type="button" aria-current={tab === t.k ? "page" : undefined} onClick={() => go(t.k)} className={`flex min-h-[44px] w-full items-center gap-3 rounded-xl px-3 text-left font-bold transition-colors ${tab === t.k ? "bg-ink text-white" : "hover:bg-lavender/60"}`}>
      <Icon name={t.k} />
      <span className="flex-1">{t.label}</span>
      {t.k === "demandes" && newRequests > 0 && <span className={`rounded-full px-2 text-sm ${tab === t.k ? "bg-white text-ink" : "bg-rose-deep text-ink"}`}>{newRequests}</span>}
      {t.k === "commandes" && newOrders > 0 && <span className={`rounded-full px-2 text-sm ${tab === t.k ? "bg-white text-ink" : "bg-rose-deep text-ink"}`}>{newOrders}</span>}
    </button>
  );

  const shopTab = SHOP.some((t) => t.k === tab) || tab === "stripe" || tab === "demandes";
  const bottom: { k: Tab | "more"; label: string }[] = [{ k: "accueil", label: "Accueil" }, { k: "commandes", label: "Commandes" }, { k: "clients", label: "Clients" }, { k: "articles", label: "Articles" }, { k: "more", label: "Plus" }];

  return (
    <div className="admin-calm min-h-screen lg:flex">
      <aside className="sticky top-0 hidden h-screen w-64 shrink-0 flex-col border-r border-ink/10 bg-white p-4 lg:flex">
        <p className="px-3 pb-1 pt-2 font-display text-xl font-bold leading-tight">{SITE.name}</p>
        <p className="px-3 pb-5 text-sm text-ink-soft">Espace de gestion</p>
        <nav className="space-y-1" aria-label="Menu">{MAIN.map(item)}</nav>
        <p className="mb-1 mt-6 px-3 text-xs font-bold uppercase tracking-wide text-ink-soft">Ma boutique</p>
        <nav className="space-y-1" aria-label="Boutique">{SHOP.map(item)}</nav>
        <div className="mt-auto space-y-1 border-t border-ink/10 pt-3">
          <Link href="/" target="_blank" className="flex min-h-[44px] items-center gap-3 rounded-xl px-3 font-bold hover:bg-lavender/60"><Icon name="site" />Voir le site</Link>
          <button type="button" onClick={onLogout} className="flex min-h-[44px] w-full items-center gap-3 rounded-xl px-3 font-bold hover:bg-lavender/60"><Icon name="out" />Déconnexion</button>
        </div>
      </aside>

      <div className="min-w-0 flex-1">
        <header className="sticky top-0 z-30 border-b border-ink/10 bg-white/90 px-4 py-3 backdrop-blur lg:px-8">
          <h1 className="text-2xl font-bold lg:text-3xl">{TITLES[tab]}</h1>
        </header>
        <main className="mx-auto max-w-5xl px-4 pb-28 pt-5 lg:px-8 lg:pb-16 lg:pt-7">{children}</main>
      </div>

      {/* Téléphone : barre du bas */}
      <nav className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t border-ink/10 bg-white pb-[env(safe-area-inset-bottom)] lg:hidden" aria-label="Menu">
        {bottom.map((b) => {
          const active = b.k === "more" ? shopTab && tab !== "articles" || more : tab === b.k;
          return (
            <button key={b.k} type="button" aria-current={active ? "page" : undefined} onClick={() => (b.k === "more" ? setMore((m) => !m) : go(b.k))} className={`relative flex min-h-[58px] flex-col items-center justify-center gap-0.5 text-xs font-bold ${active ? "text-ink" : "text-ink-soft"}`}>
              <span className={`flex h-8 w-12 items-center justify-center rounded-full transition-colors ${active ? "bg-lavender" : ""}`}><Icon name={b.k === "more" ? "more" : b.k} /></span>
              {b.label}
              {b.k === "more" && newRequests > 0 && <span className="absolute right-[18%] top-1 h-3 w-3 rounded-full bg-rose-deep" aria-label={`${newRequests} nouvelle(s) demande(s)`} />}
              {b.k === "commandes" && newOrders > 0 && <span className="absolute right-[18%] top-1 min-w-[20px] rounded-full bg-rose-deep px-1.5 text-center text-xs text-ink">{newOrders}</span>}
            </button>
          );
        })}
      </nav>
      {more && (
        <div className="fixed inset-0 z-[45] lg:hidden" onClick={() => setMore(false)}>
          <div className="absolute inset-x-3 bottom-[calc(66px+env(safe-area-inset-bottom))] space-y-1 rounded-2xl border border-ink/10 bg-white p-2 shadow-xl" onClick={(e) => e.stopPropagation()}>
            {[...MAIN.filter((t) => t.k === "demandes" || t.k === "stripe"), ...SHOP.filter((t) => t.k !== "articles")].map(item)}
            <div className="my-1 border-t border-ink/10" />
            <Link href="/" target="_blank" className="flex min-h-[44px] items-center gap-3 rounded-xl px-3 font-bold"><Icon name="site" />Voir le site</Link>
            <button type="button" onClick={onLogout} className="flex min-h-[44px] w-full items-center gap-3 rounded-xl px-3 font-bold"><Icon name="out" />Déconnexion</button>
          </div>
        </div>
      )}
    </div>
  );
}

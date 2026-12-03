"use client";

import { AnimatePresence, motion } from "motion/react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { useAuth } from "./AuthProvider";
import { useCart } from "./CartProvider";
import Logo from "./Logo";
import { NAV } from "@/lib/site";

function Person() {
  return (
    <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="12" cy="8" r="4" /><path d="M4 21c0-4.4 3.6-7 8-7s8 2.6 8 7" />
    </svg>
  );
}

function Bag() {
  return (
    <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M5 8h14l-1 12H6L5 8Z" /><path d="M9 8V6a3 3 0 0 1 6 0v2" />
    </svg>
  );
}

/** Barre collée en haut sur mobile : le menu et le panier restent à portée de pouce, où qu'on soit dans la page. */
export default function Header() {
  const { count, setOpen } = useCart();
  const { user, ready, configured } = useAuth();
  const [menu, setMenu] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const pathname = usePathname();

  // On referme le menu dès qu'on change de page.
  useEffect(() => setMenu(false), [pathname]);

  // Un trait sous la barre n'apparaît qu'une fois qu'on a défilé (setState ignoré tant que la valeur ne change pas).
  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 8);
    on();
    window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, []);

  // Menu ouvert : Échap ferme, et la page derrière ne défile plus.
  useEffect(() => {
    if (!menu) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setMenu(false);
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [menu]);

  const line = scrolled || menu ? "border-ink" : "border-transparent";

  return (
    <div className={`sticky top-0 z-50 border-b-[3px] bg-sky transition-colors duration-200 lg:relative lg:z-30 lg:!border-transparent ${line}`}>
      <header className="relative mx-auto flex max-w-6xl items-center justify-between gap-3 px-5 py-2">
        <Link href="/" aria-label="Accueil" className="block transition-transform active:scale-95">
          <Logo priority className="h-14 md:h-[96px]" />
        </Link>

        <nav aria-label="Navigation principale" className="hidden lg:block">
          <ul className="flex items-center gap-1">
            {NAV.map((n) => (
              <li key={n.href}>
                <Link href={n.href} aria-current={pathname === n.href ? "page" : undefined} className="inline-flex min-h-[44px] items-center rounded-full px-3 font-bold transition-colors hover:bg-white/70 aria-[current=page]:bg-white/70">{n.label}</Link>
              </li>
            ))}
          </ul>
        </nav>

        <div className="flex items-center gap-2">
          {!(ready && !configured) && (
            <Link
              href="/compte"
              className="sticker relative flex h-12 w-12 items-center justify-center rounded-full bg-white transition-transform active:scale-90"
              aria-label={user ? `Mon compte (${user.prenom || user.email})` : "Se connecter ou créer un compte"}
            >
              <Person />
              {user && <span className="absolute -right-1 -top-1 z-10 h-4 w-4 rounded-full border-2 border-ink bg-[#9DE49A]" aria-hidden="true" />}
            </Link>
          )}
          <button
            type="button"
            onClick={() => { setMenu(false); setOpen(true); }}
            className="sticker relative flex h-12 w-12 items-center justify-center rounded-full bg-white transition-transform active:scale-90"
            aria-label={`Ouvrir le panier, ${count} article${count > 1 ? "s" : ""}`}
          >
            <Bag />
            {count > 0 && (
              <span key={count} className="pop-in absolute -right-1.5 -top-1.5 z-10 flex h-6 min-w-6 items-center justify-center rounded-full border-2 border-ink bg-ink px-1 text-sm font-bold text-white">
                {count}
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={() => setMenu((m) => !m)}
            className="sticker flex h-12 min-w-[6rem] items-center justify-center gap-2 rounded-full bg-white px-4 font-display font-semibold transition-transform active:scale-95 lg:hidden"
            aria-expanded={menu}
            aria-controls="menu-mobile"
          >
            <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" aria-hidden="true">
              {menu ? <path d="M6 6l12 12M18 6 6 18" /> : <path d="M4 7h16M4 12h16M4 17h16" />}
            </svg>
            {menu ? "Fermer" : "Menu"}
          </button>
        </div>
      </header>

      <AnimatePresence>
        {menu && (
          <>
            <motion.button
              type="button" aria-label="Fermer le menu" tabIndex={-1}
              className="absolute inset-x-0 top-full -z-10 h-[100dvh] cursor-default bg-ink/35 lg:hidden"
              initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.18 }}
              onClick={() => setMenu(false)}
            />
            <motion.nav
              id="menu-mobile" aria-label="Navigation mobile"
              className="absolute inset-x-0 top-full max-h-[calc(100dvh-5rem)] overflow-y-auto overscroll-contain border-b-[3px] border-ink bg-white lg:hidden"
              initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.18, ease: "easeOut" }}
            >
              <ul className="mx-auto max-w-6xl px-3 py-2" style={{ paddingBottom: "max(0.5rem, env(safe-area-inset-bottom))" }}>
                {NAV.map((n) => (
                  <li key={n.href}>
                    <Link
                      href={n.href}
                      onClick={() => setMenu(false)}
                      aria-current={pathname === n.href ? "page" : undefined}
                      className="flex min-h-[52px] items-center justify-between rounded-2xl px-4 text-lg font-bold active:bg-lavender aria-[current=page]:bg-butter"
                    >
                      {n.label}
                      <span aria-hidden="true" className="text-ink-soft">›</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </motion.nav>
          </>
        )}
      </AnimatePresence>
    </div>
  );
}

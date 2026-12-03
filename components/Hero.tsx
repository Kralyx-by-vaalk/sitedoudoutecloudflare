"use client";

import Link from "next/link";
import { useState, type CSSProperties } from "react";
import { Cloud, Hills, ShapeArt, Sparkle, Sun } from "./Art";
import BookletCover from "./BookletCover";
import Mascot from "./Mascot";
import { THEMES, TINT_HEX } from "@/lib/themes";

const HERO_THEMES = THEMES.slice(0, 6);
const WORDS = "Des livrets et des jeux qui portent son prénom".split(" ");

const css = (v: Record<string, string>) => v as CSSProperties;

/** Décor flottant : animation CSS (compositeur), aucun JavaScript pendant le défilement. */
function Float({ children, className, d = 5, r = 6 }: { children: React.ReactNode; className: string; d?: number; r?: number }) {
  return (
    <div className={`float absolute ${className}`} style={css({ "--dur": `${d}s`, "--r": `${r}deg` })} aria-hidden="true">
      {children}
    </div>
  );
}

export default function Hero() {
  const [name, setName] = useState("");
  const [theme, setTheme] = useState(HERO_THEMES[0].key);

  const params = new URLSearchParams({ theme });
  if (name.trim()) params.set("prenom", name.trim());

  return (
    <section className="relative overflow-hidden bg-sky" aria-labelledby="hero-title">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0">
        <Sun className="absolute -right-4 top-4 h-28 w-28 md:right-[5%] md:h-36 md:w-36" />
        <div className="drift-r absolute left-0 top-[12%] w-40" style={css({ "--dur": "110s" })}><Cloud /></div>
        <div className="drift-l absolute left-0 top-[58%] hidden w-28 md:block" style={css({ "--dur": "85s" })}><Cloud fill="#FFF0F8" /></div>
      </div>

      <div className="relative mx-auto grid max-w-6xl items-center gap-6 px-5 pb-28 pt-4 md:grid-cols-[1.1fr_.9fr] md:pb-44 md:pt-10">
        <div>
          <h1 id="hero-title" className="text-[2.4rem] font-bold leading-[1.05] sm:text-[2.6rem] md:text-7xl">
            {WORDS.map((w, i) => (
              <span key={i} className="rise mr-[.25em] inline-block" style={css({ "--d": `${0.05 + i * 0.05}s` })}>
                {w}
              </span>
            ))}
          </h1>
          <p className="rise mt-5 max-w-md text-lg md:mt-6" style={css({ "--d": "0.5s" })}>
            Choisissez l&rsquo;univers, on prépare, on plastifie, on envoie. Écrivez son prénom sur la couverture, elle se dessine sous vos yeux.
          </p>
          <div className="rise mt-7 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:gap-4 md:mt-8" style={css({ "--d": "0.6s" })}>
            <Link href={`/atelier?${params.toString()}`} className="btn w-full sm:w-auto">Créer ce livret</Link>
            <Link href="/collections/tout" className="btn btn-soft w-full sm:w-auto">Voir la boutique</Link>
          </div>
        </div>

        <div className="relative mx-auto flex w-full max-w-[340px] flex-col items-center pt-24 md:pt-28">
          <Float className="-left-4 top-12 h-14 w-14 md:-left-6 md:top-14 md:h-16 md:w-16" d={4.5}><ShapeArt shape="star" fill="#FFE27A" className="h-full w-full" /></Float>
          <Float className="-right-3 top-28 h-12 w-12 md:-right-4 md:top-32 md:h-14 md:w-14" d={5.5} r={9}><ShapeArt shape="heart" fill="#F9CFE0" className="h-full w-full" /></Float>
          <Float className="-left-2 bottom-24 hidden h-12 w-12 md:block" d={6}><Sparkle className="h-full w-full" fill="#C9F0C4" /></Float>
          {/* La mascotte se tient sur le livret. */}
          <Mascot className="absolute right-2 top-0 z-20 w-28 md:top-2 md:w-36" />
          <div className="pop-in relative z-10 w-full -rotate-2" style={css({ "--d": "0.2s" })}>
            <BookletCover
              name={name}
              themeKey={theme}
              className="mx-auto"
              nameSlot={
                <input
                  aria-label="Prénom de l'enfant"
                  value={name}
                  onChange={(e) => setName(e.target.value.slice(0, 14))}
                  placeholder="Son prénom"
                  autoComplete="off"
                  enterKeyHint="done"
                  className="w-full border-0 border-b-[3px] border-dashed border-ink/50 bg-transparent text-center font-display text-3xl font-bold placeholder:text-ink/40"
                />
              }
            />
          </div>
          <div className="relative z-10 mt-6 flex flex-wrap justify-center gap-3" role="group" aria-label="Choisir un univers">
            {HERO_THEMES.map((t) => {
              const on = theme === t.key;
              return (
                <button
                  key={t.key} type="button" aria-label={t.label} aria-pressed={on} onClick={() => setTheme(t.key)}
                  className={`flex h-11 w-11 items-center justify-center rounded-full border-[2.5px] border-ink transition-transform duration-200 active:scale-90 ${on ? "scale-125" : "md:hover:scale-110"}`}
                  style={{ background: TINT_HEX[t.tint], boxShadow: on ? "0 0 0 3px #fff, 0 0 0 5.5px #3E3560" : "none" }}
                >
                  <ShapeArt shape={t.shape} face={false} className="h-6 w-6" />
                </button>
              );
            })}
          </div>
        </div>
      </div>
      <Hills className="absolute bottom-0 left-0 h-24 w-full md:h-40" />
    </section>
  );
}

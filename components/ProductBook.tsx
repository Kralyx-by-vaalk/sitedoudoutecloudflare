"use client";

import { ShapeArt, Sparkle } from "./Art";
import Flipbook, { type FlipPage } from "./Flipbook";
import Logo from "./Logo";
import { usePrenom } from "./AddToCart";
import { SHAPE_ORDER, TINT_HEX, type Shape, type Tint } from "@/lib/themes";

function Slots({ shape }: { shape: Shape }) {
  return (
    <div className="flex items-center justify-around">
      {[0, 1, 2].map((i) => (
        <div key={i} className="flex h-16 w-16 items-center justify-center rounded-full border-[3px] border-dashed border-ink/50">
          {i === 0 && <ShapeArt shape={shape} className="h-11 w-11" />}
        </div>
      ))}
    </div>
  );
}

/** Aperçu illustré d'un livret : on tourne les pages comme sur un cahier à spirale. */
export default function ProductBook({ name, tint, shape }: { name: string; tint: Tint; shape: Shape }) {
  const { prenom } = usePrenom();
  const others = SHAPE_ORDER.filter((s) => s !== shape);
  const pages: FlipPage[] = [
    {
      key: "couverture", bg: TINT_HEX[tint],
      node: (
        <div className="flex h-full flex-col items-center justify-between px-8 pb-8 pt-14 text-center">
          <p className="font-display font-semibold text-ink-soft">Le livret de</p>
          <ShapeArt shape={shape} className="h-36 w-36 -rotate-6" />
          <p className="break-words font-display text-4xl font-bold leading-tight">{prenom.trim() || "Son prénom"}</p>
          <p className="font-display text-sm font-semibold text-ink-soft">{name}</p>
        </div>
      ),
    },
    {
      key: "p1", bg: "#fff",
      node: (
        <div className="flex h-full flex-col justify-between p-8 pl-12">
          <p className="font-display text-3xl font-bold">À toi de jouer !</p>
          <ShapeArt shape={shape} className="mx-auto h-32 w-32 rotate-3" />
          <Slots shape={shape} />
          <p className="text-center text-sm text-ink-soft">Décolle, recolle, recommence.</p>
        </div>
      ),
    },
    {
      key: "p2", bg: "#FFF8DC",
      node: (
        <div className="flex h-full flex-col p-8 pl-12">
          <p className="font-display text-3xl font-bold">Lequel manque ?</p>
          <div className="my-auto grid grid-cols-3 gap-4">
            {others.slice(0, 5).map((s) => <ShapeArt key={s} shape={s} className="mx-auto h-16 w-16" />)}
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full border-[3px] border-dashed border-ink/50 font-display text-2xl text-ink-soft">?</div>
          </div>
        </div>
      ),
    },
    {
      key: "p3", bg: "#fff",
      node: (
        <div className="flex h-full flex-col p-8 pl-12">
          <p className="font-display text-3xl font-bold">Mon petit mot</p>
          <div className="mt-6 space-y-8">
            {[0, 1, 2, 3].map((i) => <div key={i} className="border-b-2 border-dashed border-ink/30" />)}
          </div>
          <Sparkle className="ml-auto mt-auto h-12 w-12" />
        </div>
      ),
    },
    {
      key: "dos", bg: TINT_HEX[tint],
      node: (
        <div className="flex h-full flex-col items-center justify-center gap-4 p-8 pl-12 text-center">
          <Logo className="h-32" />
          <p className="font-display text-lg font-semibold">Préparé à la main, avec amour.</p>
        </div>
      ),
    },
  ];

  return <Flipbook pages={pages} hint="Aperçu illustré, faites glisser pour feuilleter." />;
}

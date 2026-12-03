"use client";

import Link from "next/link";
import { useState } from "react";
import ProductArt from "./ProductArt";
import { useCart } from "./CartProvider";
import { ageLabel, euro, isPerso, mainImage, type Item } from "@/lib/catalog";

export default function ProductCard({ p }: { p: Item }) {
  const { add, setOpen } = useCart();
  const [added, setAdded] = useState(false);
  const href = p.custom ? "/atelier" : `/produit/${p.slug}`;
  const needsOptions = p.custom || isPerso(p);
  const age = ageLabel(p);
  const img = mainImage(p);
  const badge = p.custom ? "Sur mesure" : isPerso(p) ? "Personnalisable" : null;

  const quickAdd = () => {
    add({ slug: p.slug, name: p.name, price: p.from, tint: p.tint, shape: p.shape, image: mainImage(p), details: [] });
    setAdded(true);
    setOpen(true);
    setTimeout(() => setAdded(false), 1600);
  };

  return (
    <article className="group card-lift flex h-full flex-col">
      <Link href={href} className="sticker relative block overflow-hidden rounded-[28px] bg-white" aria-label={p.name}>
        {img ? (
          // eslint-disable-next-line @next/next/no-img-element
          <div className="relative aspect-square"><img src={img} alt="" loading="lazy" decoding="async" className="absolute inset-0 h-full w-full object-cover" /></div>
        ) : (
          <ProductArt tint={p.tint} shape={p.shape} className="aspect-square" />
        )}
        {age && <span className="absolute bottom-3 left-3 z-10 rounded-full border-2 border-ink bg-white px-3 py-0.5 text-sm font-bold">{age}</span>}
        {badge && <span className="absolute left-3 top-3 z-10 rounded-full border-2 border-ink bg-white px-3 py-0.5 text-sm font-bold">{badge}</span>}
      </Link>
      <div className="mt-4 flex flex-1 flex-col px-1">
        <h3 className="text-lg font-bold leading-tight"><Link href={href} className="hover:underline">{p.name}</Link></h3>
        <p className="mt-1 flex-1 text-[0.95rem] text-ink-soft">{p.blurb}</p>
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
          <p className="font-display text-lg font-bold">{p.custom || p.slug === "box-noel" ? "dès " : ""}{euro(p.from)}{p.oldPrice && p.oldPrice > p.from ? <s className="ml-2 text-sm font-semibold text-ink-soft">{euro(p.oldPrice)}</s> : null}</p>
          {needsOptions ? (
            <Link href={href} className="btn btn-soft !min-h-[44px] !px-4 !py-1 !text-base">{p.custom ? "Créer" : "Choisir"}</Link>
          ) : (
            <button type="button" onClick={quickAdd} className="btn !min-h-[44px] !px-4 !py-1 !text-base" aria-label={`Ajouter ${p.name} au panier`}>
              {added ? "Ajouté !" : "Ajouter"}
            </button>
          )}
        </div>
      </div>
    </article>
  );
}

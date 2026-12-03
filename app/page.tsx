import Link from "next/link";
import { ShapeArt } from "@/components/Art";
import Hero from "@/components/Hero";
import Marquee from "@/components/Marquee";
import Mascot from "@/components/Mascot";
import ProductArt from "@/components/ProductArt";
import ProductCard from "@/components/ProductCard";
import Reveal from "@/components/Reveal";
import Scene from "@/components/Scene";
import { bestsellers, buildCollections } from "@/lib/catalog";
import { freeShippingThreshold } from "@/lib/shipping";
import { getPublicItems, getShipping } from "@/lib/store";
import { SITE } from "@/lib/site";
import type { Shape, Tint } from "@/lib/themes";

const TILES: { handle: string; tint: Tint; shape: Shape; label: string }[] = [
  { handle: "livrets", tint: "rose", shape: "heart", label: "Les livrets" },
  { handle: "jeux", tint: "butter", shape: "star", label: "Jeux & affiches" },
  { handle: "accessoires", tint: "mint", shape: "leaf", label: "Accessoires" },
];

const promises = (freeFrom: number | null) => [
  { shape: "heart" as const, tint: "#F9CFE0", title: "Fait main", text: "Préparé avec soin, un par un." },
  { shape: "drop" as const, tint: "#D0DEFF", title: "Plastifié", text: "Résiste aux petites mains." },
  { shape: "star" as const, tint: "#FFEDB3", title: "À son prénom", text: "Sa couverture, son univers." },
  { shape: "cloud" as const, tint: "#E0D8FA", title: "Livré chez vous", text: freeFrom !== null ? `Offert dès ${freeFrom} €.` : "Expédié avec soin." },
];

// Page statique mise en cache (renvoyée instantanément) ; régénérée toutes les 60 s et vidée à chaque enregistrement dans /admin.
export const revalidate = 60;

export default async function Home() {
  const items = await getPublicItems();
  const PROMISES = promises(freeShippingThreshold(await getShipping(), SITE.freeShippingFrom));
  const COLLECTIONS = buildCollections(items);
  const featured = bestsellers(items);
  const chouchous = featured.length > 0 ? featured : items; // aucun « chouchou » coché dans l'admin : on montre quand même des produits
  return (
    <>
      <Hero />
      <Marquee />

      <Scene tone="page" wave={false}>
        <Reveal>
          <div className="flex flex-wrap items-end justify-between gap-4">
            <h2 className="text-3xl font-bold md:text-5xl">Les chouchous</h2>
            <Link href="/collections/tout" className="btn btn-soft">Tout voir</Link>
          </div>
        </Reveal>
        <ul className="mt-10 grid grid-cols-2 gap-x-4 gap-y-10 md:gap-x-6 lg:grid-cols-4">
          {chouchous.slice(0, 4).map((p, i) => (
            <li key={p.slug}><Reveal delay={i * 0.08}><ProductCard p={p} /></Reveal></li>
          ))}
        </ul>
      </Scene>

      <Scene tone="rose">
        <div className="grid items-center gap-8 md:grid-cols-[1fr_auto]">
          <Reveal>
            <h2 className="text-3xl font-bold md:text-5xl">Un livret qui lui ressemble vraiment</h2>
            <p className="mt-4 max-w-lg text-lg">Son prénom, ses passions, son rythme. Vous choisissez, on prépare le reste.</p>
            <Link href="/atelier" className="btn btn-soft mt-7">Créer son livret</Link>
          </Reveal>
          <Reveal from="pop"><Mascot className="mx-auto w-56 md:w-72" /></Reveal>
        </div>
      </Scene>

      <Scene tone="lavender">
        <Reveal><h2 className="text-3xl font-bold md:text-5xl">Explorer la boutique</h2></Reveal>
        <ul className="mt-10 grid gap-6 md:grid-cols-3">
          {TILES.map((t, i) => (
            <li key={t.handle}>
              <Reveal from="pop" delay={i * 0.1}>
                <Link href={`/collections/${t.handle}`} className="group sticker block overflow-hidden rounded-[32px] bg-white">
                  <ProductArt tint={t.tint} shape={t.shape} className="aspect-[4/3]" />
                  <span className="flex items-center justify-between px-5 py-4 font-display text-2xl font-bold">
                    {t.label}
                    <span className="text-base font-semibold text-ink-soft">{COLLECTIONS[t.handle].items.length} produits</span>
                  </span>
                </Link>
              </Reveal>
            </li>
          ))}
        </ul>
      </Scene>

      <Scene tone="sky">
        <ul className="grid grid-cols-2 gap-6 md:grid-cols-4">
          {PROMISES.map((p, i) => (
            <li key={p.title} className="text-center">
              <Reveal from="pop" delay={i * 0.08}>
                <div className="sticker blob-a mx-auto mb-3 flex h-24 w-24 items-center justify-center" style={{ background: p.tint }}>
                  <ShapeArt shape={p.shape} className="h-14 w-14" />
                </div>
                <h3 className="text-xl font-bold">{p.title}</h3>
                <p className="text-ink-soft">{p.text}</p>
              </Reveal>
            </li>
          ))}
        </ul>
      </Scene>
    </>
  );
}

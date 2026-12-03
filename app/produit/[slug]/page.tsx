import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import AddToCart, { PrenomProvider } from "@/components/AddToCart";
import ProductBook from "@/components/ProductBook";
import ProductArt from "@/components/ProductArt";
import ProductCard from "@/components/ProductCard";
import Scene from "@/components/Scene";
import Gallery from "@/components/Gallery";
import { COLLECTION_LABEL, euro } from "@/lib/catalog";
import { freeShippingThreshold } from "@/lib/shipping";
import { getPublicItems, getShipping } from "@/lib/store";
import { SITE } from "@/lib/site";

// Page statique mise en cache (renvoyée instantanément) ; régénérée toutes les 60 s et vidée à chaque enregistrement dans /admin.
export const revalidate = 60;

// Pages produit pré-générées au build ; les nouveaux produits ajoutés ensuite sont générés à la première visite puis mis en cache.
export async function generateStaticParams() {
  return (await getPublicItems()).map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const p = (await getPublicItems()).find((x) => x.slug === slug);
  return { title: p?.name ?? "Produit", description: p?.blurb };
}

export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const all = await getPublicItems();
  const freeFrom = freeShippingThreshold(await getShipping(), SITE.freeShippingFrom);
  const p = all.find((x) => x.slug === slug);
  if (!p) notFound();
  const photos = p.images?.length ? p.images : p.image ? [p.image] : [];
  const related = all.filter((x) => x.collection === p.collection && x.slug !== p.slug).slice(0, 4);
  const back = COLLECTION_LABEL[p.collection];

  return (
    <>
      <Scene tone="page" wave={false}>
        <nav aria-label="Fil d'Ariane" className="mb-6 text-sm">
          <Link href="/collections/tout" className="underline-offset-4 hover:underline">Boutique</Link> /{" "}
          <Link href={`/collections/${p.collection}`} className="underline-offset-4 hover:underline">{back}</Link>
        </nav>
        <PrenomProvider>
        <div className="grid gap-10 md:grid-cols-2">
          {photos.length > 0 ? (
            <Gallery images={photos} alt={p.name} />
          ) : p.collection === "livrets" ? (
            <ProductBook name={p.name} tint={p.tint} shape={p.shape} />
          ) : (
            <div className="group sticker overflow-hidden rounded-[32px]">
              <ProductArt tint={p.tint} shape={p.shape} className="aspect-square" />
            </div>
          )}
          <div>
            <h1 className="text-4xl font-bold md:text-5xl">{p.name}</h1>
            <p className="mt-3 font-display text-3xl font-bold">{euro(p.from)}{p.oldPrice && p.oldPrice > p.from ? <s className="ml-3 text-xl font-semibold text-ink-soft">{euro(p.oldPrice)}</s> : null}</p>
            <p className="mt-4 text-lg">{p.blurb}</p>
            <AddToCart p={p} />
            <div className="mt-8 space-y-3">
              <details className="sticker rounded-2xl bg-white p-4" open>
                <summary className="cursor-pointer font-display text-lg font-bold">Ce qu&rsquo;il y a dedans</summary>
                <p className="mt-2 whitespace-pre-line text-ink-soft">{p.description ?? "[À compléter : contenu, dimensions, nombre de pages ou de pièces, âge conseillé.]"}</p>
              </details>
              <details className="sticker rounded-2xl bg-white p-4">
                <summary className="cursor-pointer font-display text-lg font-bold">Livraison</summary>
                <p className="mt-2 text-ink-soft">{freeFrom !== null ? `Livraison offerte dès ${freeFrom} € d’achat. ` : ""}Frais de port calculés selon le poids de la commande, avec le transporteur de votre choix.</p>
              </details>
              <details className="sticker rounded-2xl bg-white p-4">
                <summary className="cursor-pointer font-display text-lg font-bold">Entretien</summary>
                <p className="mt-2 text-ink-soft">Pages plastifiées : un coup d&rsquo;éponge humide suffit.</p>
              </details>
            </div>
          </div>
        </div>
        </PrenomProvider>
      </Scene>
      {related.length > 0 && (
        <Scene tone="lavender">
          <h2 className="mb-8 text-3xl font-bold">Ils vont bien ensemble</h2>
          <ul className="grid grid-cols-2 gap-x-4 gap-y-10 lg:grid-cols-4">
            {related.map((r) => <li key={r.slug}><ProductCard p={r} /></li>)}
          </ul>
        </Scene>
      )}
      <div className="h-20 md:hidden" aria-hidden="true" />
    </>
  );
}

import type { Metadata } from "next";
import { notFound } from "next/navigation";
import CollectionView from "@/components/CollectionView";
import Scene from "@/components/Scene";
import { buildCollections } from "@/lib/catalog";
import { getPublicItems } from "@/lib/store";

// Page statique mise en cache (renvoyée instantanément) ; régénérée toutes les 60 s et vidée à chaque enregistrement dans /admin.
export const revalidate = 60;

/** Ordre des sections sur « Toute la boutique » : le même que le menu du haut. */
const SECTIONS = ["livrets", "jeux", "accessoires"];

export function generateStaticParams() {
  return Object.keys(buildCollections([])).map((handle) => ({ handle }));
}

export async function generateMetadata({ params }: { params: Promise<{ handle: string }> }): Promise<Metadata> {
  const { handle } = await params;
  return { title: buildCollections([])[handle]?.title ?? "Boutique" };
}

export default async function Page({ params }: { params: Promise<{ handle: string }> }) {
  const { handle } = await params;
  const all = buildCollections(await getPublicItems());
  const c = all[handle];
  if (!c) notFound();
  return (
    <>
      <section className="bg-butter" aria-labelledby="titre">
        <div className="mx-auto max-w-6xl px-5 pb-14 pt-4 md:pb-20">
          <h1 id="titre" className="text-4xl font-bold md:text-6xl">{c.title}</h1>
          <p className="mt-3 max-w-xl text-lg">{c.intro}</p>
        </div>
      </section>
      <Scene tone="page">
        <CollectionView
          items={c.items}
          sections={handle === "tout" ? SECTIONS.map((h) => ({ handle: h, title: all[h].title, intro: all[h].intro, items: all[h].items })) : undefined}
        />
      </Scene>
    </>
  );
}

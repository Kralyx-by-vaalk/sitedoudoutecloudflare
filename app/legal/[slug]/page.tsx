import { notFound } from "next/navigation";
import Scene from "@/components/Scene";
import { LEGAL } from "@/lib/site";

export function generateStaticParams() {
  return LEGAL.map((l) => ({ slug: l.slug }));
}

export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const page = LEGAL.find((l) => l.slug === slug);
  if (!page) notFound();
  return (
    <>
      <section className="bg-lavender" aria-labelledby="titre">
        <div className="mx-auto max-w-6xl px-5 pb-16 pt-6">
          <h1 id="titre" className="text-4xl font-bold md:text-5xl">{page.label}</h1>
        </div>
      </section>
      <Scene tone="page">
        <div className="mx-auto max-w-2xl space-y-4">
          <p>Page à compléter avant la mise en ligne : un site qui vend doit afficher ces informations (identité de l&rsquo;entreprise, SIRET, hébergeur, conditions de vente, droit de rétractation, médiateur de la consommation).</p>
        </div>
      </Scene>
    </>
  );
}

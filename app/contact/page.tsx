import type { Metadata } from "next";
import ContactForm from "@/components/ContactForm";
import Scene from "@/components/Scene";
import { getPublicItems } from "@/lib/store";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Contact" };

export default async function Page({ searchParams }: { searchParams: Promise<{ produit?: string }> }) {
  const { produit } = await searchParams;
  const found = (await getPublicItems()).find((p) => p.slug === produit);
  const initial = found ? `Bonjour, je suis intéressé(e) par « ${found.name} ». ` : "";
  return (
    <>
      <section className="bg-sky" aria-labelledby="titre">
        <div className="mx-auto max-w-6xl px-5 pb-16 pt-6 md:pb-24">
          <h1 id="titre" className="text-4xl font-bold md:text-6xl">Dites-nous tout</h1>
          <p className="mt-4 max-w-xl text-lg">Une question, une commande, une idée de thème : on lit tout et on répond vite.</p>
        </div>
      </section>
      <Scene tone="page">
        <div className="mx-auto max-w-xl">
          <ContactForm initialMessage={initial} />
        </div>
      </Scene>
    </>
  );
}

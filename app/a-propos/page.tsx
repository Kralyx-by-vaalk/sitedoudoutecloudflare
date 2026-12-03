import type { Metadata } from "next";
import Scene from "@/components/Scene";
import { Cloud } from "@/components/Art";
import { SITE } from "@/lib/site";

export const metadata: Metadata = { title: "Notre histoire" };

// TODO : remplacer par votre vraie histoire. Les paragraphes ci-dessous sont des modèles.
export default function Page() {
  return (
    <>
      <section className="bg-peach" aria-labelledby="titre">
        <div className="mx-auto max-w-6xl px-5 pb-16 pt-6 md:pb-24">
          <h1 id="titre" className="text-4xl font-bold md:text-6xl">Notre histoire</h1>
        </div>
      </section>
      <Scene tone="page">
        <div className="mx-auto max-w-2xl space-y-5 text-lg">
          <Cloud className="w-32" />
          <p>Chez {SITE.name}, tout est parti d&rsquo;un enfant curieux et d&rsquo;un cadeau fait main. [Racontez ici le déclic : qui, quand, pourquoi.]</p>
          <p>[Dites ce qui vous anime : faire sourire, éveiller, créer des moments complices entre petits et grands.]</p>
          <p>[Présentez votre façon de travailler : chaque livret est pensé, testé et ajusté avec soin.]</p>
        </div>
      </Scene>
    </>
  );
}

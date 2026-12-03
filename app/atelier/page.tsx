import type { Metadata } from "next";
import BookletBuilder from "@/components/BookletBuilder";
import Scene from "@/components/Scene";
import { getPublicBooklet } from "@/lib/store";

export const metadata: Metadata = { title: "Créer mon livret" };

export default async function Atelier({ searchParams }: { searchParams: Promise<{ theme?: string; prenom?: string }> }) {
  const [{ theme, prenom }, catalog] = await Promise.all([searchParams, getPublicBooklet()]);
  return (
    <>
      <section className="bg-lavender" aria-labelledby="titre">
        <div className="mx-auto max-w-6xl px-5 pb-16 pt-6 md:pb-24">
          <h1 id="titre" className="text-4xl font-bold md:text-6xl">Créer son livret</h1>
          <p className="mt-4 max-w-xl text-lg">Choisissez la couverture, composez les pages une par une, et le livret prend forme sous vos yeux.</p>
        </div>
      </section>
      <Scene tone="page">
        <BookletBuilder catalog={catalog} initialTheme={theme} initialName={prenom?.slice(0, 14)} />
      </Scene>
    </>
  );
}

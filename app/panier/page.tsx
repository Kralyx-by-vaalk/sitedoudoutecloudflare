import type { Metadata } from "next";
import CartPage from "@/components/CartPage";
import Scene from "@/components/Scene";

export const metadata: Metadata = { title: "Mon panier", robots: { index: false } };

export default function Page() {
  return (
    <>
      <section className="bg-mint" aria-labelledby="titre">
        <div className="mx-auto max-w-6xl px-5 pb-14 pt-4"><h1 id="titre" className="text-4xl font-bold md:text-6xl">Mon panier</h1></div>
      </section>
      <Scene tone="page"><CartPage /></Scene>
    </>
  );
}

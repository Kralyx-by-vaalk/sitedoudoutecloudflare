import type { Metadata } from "next";
import Checkout from "@/components/Checkout";
import Scene from "@/components/Scene";

export const metadata: Metadata = { title: "Commande" };

export default function Page() {
  return (
    <>
      <section className="bg-mint" aria-labelledby="titre">
        <div className="mx-auto max-w-6xl px-5 pb-14 pt-4"><h1 id="titre" className="text-4xl font-bold md:text-6xl">Ma commande</h1></div>
      </section>
      <Scene tone="page"><Checkout /></Scene>
    </>
  );
}

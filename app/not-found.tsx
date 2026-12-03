import Link from "next/link";
import Mascot from "@/components/Mascot";
import Scene from "@/components/Scene";
import { MASCOT } from "@/lib/site";

export default function NotFound() {
  return (
    <Scene tone="sky" wave={false}>
      <div className="mx-auto max-w-lg text-center">
        <Mascot mood="oops" className="mx-auto w-56" />
        <h1 className="mt-6 text-4xl font-bold">Oups, cette page s&rsquo;est envolée</h1>
        <p className="mt-3 text-lg">{MASCOT.name} a cherché partout, mais elle est introuvable. Retournons jouer ailleurs.</p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Link href="/" className="btn">Retour à l&rsquo;accueil</Link>
          <Link href="/collections/tout" className="btn btn-soft">Voir la boutique</Link>
        </div>
      </div>
    </Scene>
  );
}

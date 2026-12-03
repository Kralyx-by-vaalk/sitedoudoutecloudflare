import Link from "next/link";
import { Hills } from "./Art";
import Logo from "./Logo";
import Mascot from "./Mascot";
import { LEGAL, MASCOT, NAV, SITE } from "@/lib/site";

export default function Footer({ freeFrom }: { freeFrom: number | null }) {
  return (
    <footer className="relative mt-0 bg-sky">
      <Hills className="block h-28 w-full md:h-40" />
      <div className="bg-[#E4F8E1]">
        <div className="mx-auto grid max-w-6xl gap-10 px-5 pb-10 pt-4 md:grid-cols-[1.2fr_1fr_1fr]">
          <div>
            <Logo className="h-36" />
            <p className="mt-2 max-w-xs">{SITE.tagline}.</p>
            {freeFrom !== null && <p className="mt-3 font-semibold">Livraison offerte dès {freeFrom} € d&rsquo;achat.</p>}
            <div className="mt-4 flex items-end gap-3">
              <Mascot className="w-20 shrink-0" />
              <p className="mb-2 font-display text-lg font-semibold leading-snug">{MASCOT.name} te dit à bientôt !</p>
            </div>
          </div>
          <nav aria-label="Pied de page">
            <p className="font-display text-lg font-semibold">Se promener</p>
            <ul className="mt-2">
              {NAV.map((n) => (
                <li key={n.href}>
                  <Link href={n.href} className="inline-flex min-h-[44px] items-center underline-offset-4 hover:underline">
                    {n.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
          <div>
            <p className="font-display text-lg font-semibold">Nous suivre</p>
            <ul className="mt-2">
              {(["instagram", "facebook", "tiktok"] as const).map((k) => (
                <li key={k}>
                  <a href={SITE.social[k]} className="inline-flex min-h-[44px] items-center capitalize underline-offset-4 hover:underline" rel="noopener noreferrer" target="_blank">
                    {k}
                  </a>
                </li>
              ))}
            </ul>
            <p className="mt-4 font-display text-lg font-semibold">Les papiers</p>
            <ul className="mt-2">
              {LEGAL.map((l) => (
                <li key={l.slug}>
                  <Link href={`/legal/${l.slug}`} className="inline-flex min-h-[44px] items-center underline-offset-4 hover:underline">
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </div>
        <p className="px-5 pb-8 text-center text-sm text-ink-soft">© {new Date().getFullYear()} {SITE.name}</p>
      </div>
    </footer>
  );
}

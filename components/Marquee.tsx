import { ShapeArt } from "./Art";
import { THEMES } from "@/lib/themes";

/** Bandeau défilant des univers. Le contenu est doublé pour une boucle sans saut. */
export default function Marquee() {
  const row = (hidden: boolean) => (
    <ul className="flex shrink-0 items-center gap-8 pr-8" aria-hidden={hidden || undefined}>
      {THEMES.map((t) => (
        <li key={t.key} className="flex items-center gap-3 font-display text-3xl font-bold md:text-5xl">
          <ShapeArt shape={t.shape} className="h-10 w-10 md:h-14 md:w-14" />
          {t.label}
        </li>
      ))}
    </ul>
  );
  return (
    <div className="marquee overflow-hidden border-y-[3px] border-ink bg-butter py-5" style={{ "--dur": "45s" } as React.CSSProperties}>
      <div className="marquee-track">{row(false)}{row(true)}</div>
    </div>
  );
}

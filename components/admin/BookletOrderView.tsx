"use client";

import { useEffect } from "react";
import CoverArt from "@/components/CoverArt";
import Flipbook, { type FlipPage } from "@/components/Flipbook";
import Logo from "@/components/Logo";
import SheetArt from "@/components/SheetArt";
import type { BookletCatalog } from "@/lib/booklet";
import { parseBooklet, type BookletOrder } from "@/lib/booklet-order";
import type { ShopSettings } from "@/lib/settings";
import { THEMES, TINT_HEX } from "@/lib/themes";

/** Retrouve la couverture dans le catalogue actuel (par son nom, comme le fait le calcul du prix). null = supprimée ou renommée depuis la commande. */
function findCover(b: BookletOrder, cat: BookletCatalog) {
  const regular = cat.covers.find((c) => c.name === b.coverRaw);
  if (regular) return { image: regular.image, theme: regular.theme, namePos: regular.namePos, label: regular.name, theme_text: "" };
  const exact = cat.customCovers.find((c) => c.name === b.coverRaw);
  const asked = cat.customCovers.find((c) => c.askTheme && b.coverRaw.startsWith(`${c.name} (`));
  const custom = exact ?? asked;
  if (!custom) return null;
  return { image: custom.image, theme: custom.theme, namePos: (custom.image ? "none" : "bottom") as "none" | "bottom", label: custom.name, theme_text: asked && !exact ? b.coverRaw.slice(asked.name.length + 2, -1) : "" };
}

const Tag = ({ children, tone = "bg-white" }: { children: React.ReactNode; tone?: string }) => (
  <span className={`inline-block rounded-full border-2 border-ink px-3 py-0.5 text-sm font-bold ${tone}`}>{children}</span>
);

/** Fiche de préparation d'un livret personnalisé : l'essentiel, dans l'ordre où on prépare. */
export function BookletFiche({ details, catalog, onPreview }: { details: string[]; catalog: BookletCatalog; onPreview: () => void }) {
  const b = parseBooklet(details);
  if (!b) return null;
  const cover = findCover(b, catalog);
  const themeText = cover?.theme_text;
  return (
    <div className="mt-2 space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <p className="font-display text-3xl font-bold leading-none">{b.name ?? <span className="text-xl text-ink-soft">Sans prénom</span>}</p>
        {b.gender && <Tag>{b.gender}</Tag>}
        <Tag tone={b.ready ? "bg-mint" : "bg-white"}>{b.ready ? "Prêt à l'emploi" : "Standard"}</Tag>
        {b.gift && <Tag tone="bg-rose">🎁 Emballage cadeau</Tag>}
      </div>

      <div>
        <p className="text-sm font-bold uppercase tracking-wide text-ink-soft">Couverture</p>
        <p className="text-lg font-bold">{cover?.label ?? b.coverRaw}</p>
        {themeText && <p className="mt-1 rounded-xl border-2 border-dashed border-ink/50 bg-butter px-3 py-1 font-bold">Thème demandé : « {themeText} »</p>}
        {!cover && <p className="text-sm text-ink-soft">⚠️ Introuvable dans le catalogue actuel (renommée ou supprimée depuis la commande).</p>}
      </div>

      <div>
        <p className="text-sm font-bold uppercase tracking-wide text-ink-soft">{b.pages.length} page{b.pages.length > 1 ? "s" : ""}, dans cet ordre</p>
        <ol className="mt-1 space-y-1">
          {b.pages.map((p, i) => (
            <li key={i} className="flex items-center gap-3">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border-2 border-ink bg-lavender text-sm font-bold">{i + 1}</span>
              <span className="font-bold">{p}</span>
            </li>
          ))}
        </ol>
        <p className="mt-1 text-sm text-ink-soft">+ couverture au début, dernière page du site à la fin.</p>
      </div>

      {b.notes && (
        <div className="rounded-2xl border-[3px] border-ink bg-butter p-3">
          <p className="text-sm font-bold uppercase tracking-wide">À lire : précisions du client</p>
          <p className="mt-1 whitespace-pre-wrap break-words font-bold">{b.notes}</p>
        </div>
      )}
      {b.extra.map((x, i) => <p key={i} className="break-words text-sm text-ink-soft">{x}</p>)}

      <button type="button" className="btn btn-soft w-full !min-h-[48px] !text-base" onClick={onPreview}>👁 Prévisualiser le livret</button>
    </div>
  );
}

/** Aperçu feuilletable : exactement le même rendu que l'étape « Mon livret » du configurateur, avec le prénom et les pages de la commande. */
export function BookletPreview({ details, catalog, settings, onClose }: { details: string[]; catalog: BookletCatalog; settings: ShopSettings; onClose: () => void }) {
  const b = parseBooklet(details);
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener("keydown", k, true);
    return () => window.removeEventListener("keydown", k, true);
  }, [onClose]);
  if (!b) return null;

  const cover = findCover(b, catalog);
  const name = b.name ?? "";
  const showName = b.name !== null;
  const pages: FlipPage[] = [
    {
      key: "cover",
      node: <CoverArt image={cover?.image} theme={cover?.theme ?? THEMES[0].key} namePos={cover?.namePos ?? "bottom"} name={name} showName={showName} className="!h-full !aspect-auto" />,
    },
    ...b.pages.map((p, i) => {
      const sheet = catalog.sheets.find((s) => s.name === p);
      return {
        key: `p${i}`,
        node: sheet ? (
          <SheetArt sheet={sheet} name={name} showName={showName} className="!h-full !aspect-auto" />
        ) : (
          <div className="flex h-full flex-col items-center justify-center gap-2 p-6 text-center">
            <p className="font-display text-2xl font-bold">{p}</p>
            <p className="text-sm text-ink-soft">Aperçu indisponible : cette page n&rsquo;existe plus dans le catalogue.</p>
          </div>
        ),
      };
    }),
    {
      key: "back",
      bg: TINT_HEX[settings.backTint],
      node: (
        <div className="flex h-full flex-col items-center justify-center gap-3 p-6 text-center">
          <Logo className="h-28" />
          {settings.backText && <p className="font-display font-semibold">{settings.backText}</p>}
        </div>
      ),
    },
  ];

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center overflow-y-auto bg-ink/70 p-4" onClick={onClose}>
      <div role="dialog" aria-modal="true" aria-label="Aperçu du livret" className="sticker my-auto w-full max-w-md rounded-[28px] bg-page p-5" onClick={(e) => e.stopPropagation()}>
        <div className="mb-4 flex items-start justify-between gap-3">
          <div>
            <h3 className="text-xl font-bold">{b.name ? `Livret de ${b.name}` : "Livret sans prénom"}</h3>
            <p className="text-sm text-ink-soft">{b.pages.length} page{b.pages.length > 1 ? "s" : ""} + couverture</p>
          </div>
          <button type="button" className="min-h-[44px] min-w-[44px] text-2xl font-bold" onClick={onClose} aria-label="Fermer l'aperçu">✕</button>
        </div>
        <Flipbook pages={pages} hint="Faites glisser ou utilisez les flèches pour tourner les pages." />
        {cover?.theme_text && <p className="mt-3 rounded-xl border-2 border-dashed border-ink/50 bg-butter px-3 py-1 text-center text-sm font-bold">Couverture sur mesure : thème « {cover.theme_text} » (dessin d&rsquo;exemple ci-dessus)</p>}
      </div>
    </div>
  );
}

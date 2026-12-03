"use client";

import { AnimatePresence, motion, Reorder, useDragControls, type Transition } from "motion/react";
import { useEffect, useMemo, useRef, useState } from "react";
import CoverArt from "./CoverArt";
import { useCart } from "./CartProvider";
import Flipbook, { type FlipPage } from "./Flipbook";
import Logo from "./Logo";
import { MascotBubble, type Mood } from "./Mascot";
import SheetArt from "./SheetArt";
import { euro } from "@/lib/catalog";
import { GENDERS, categoriesOf, matchGender, type BookletCatalog, type Gender, type Sheet } from "@/lib/booklet";
import { useShopSettings } from "./ShopSettings";
import { THEMES, TINT_HEX } from "@/lib/themes";

const STEPS = ["Pour qui", "Couverture", "Pages", "Récap"];
const TITLES = ["Pour qui est ce livret ?", "Choisis sa couverture", "Compose ses pages", "Voilà son livret !"];

type Preview = { kind: "cover" | "sheet"; id: string } | null;

// Glissements courts et nets (bien plus fluides sur mobile qu'un ressort qui oscille).
const SLIDE: Transition = { duration: 0.28, ease: [0.32, 0.72, 0, 1] };

/** Une page dans « Mon livret » : on la réordonne en tirant la poignée (le reste de la ligne laisse défiler le tiroir). */
function TrayItem({ s, i, count, name, showName, onMove, onRemove }: { s: Sheet; i: number; count: number; name: string; showName: boolean; onMove: (id: string, d: -1 | 1) => void; onRemove: (id: string) => void }) {
  const controls = useDragControls();
  return (
    <Reorder.Item as="li" value={s.id} dragListener={false} dragControls={controls} className="flex items-center gap-1.5 rounded-2xl border-2 border-ink bg-white p-2" whileDrag={{ scale: 1.03, boxShadow: "4px 4px 0 #3E3560" }}>
      <button type="button" onPointerDown={(e) => controls.start(e)} className="flex h-11 w-8 shrink-0 cursor-grab touch-none items-center justify-center text-ink-soft active:cursor-grabbing" aria-label={`Déplacer ${s.name} (glisser)`}>
        <svg viewBox="0 0 12 18" className="h-5 w-3" fill="currentColor" aria-hidden="true">{[3, 9, 15].map((y) => <g key={y}><circle cx="3" cy={y} r="1.6" /><circle cx="9" cy={y} r="1.6" /></g>)}</svg>
      </button>
      <div className="w-10 shrink-0 overflow-hidden rounded-lg border-2 border-ink"><SheetArt sheet={s} name={name} showName={showName} /></div>
      <p className="min-w-0 flex-1 truncate text-sm font-bold">{i + 1}. {s.name}</p>
      <button type="button" onClick={() => onMove(s.id, -1)} disabled={i === 0} className="h-11 w-9 rounded-full text-lg disabled:opacity-30 active:bg-lavender" aria-label={`Monter ${s.name}`}>↑</button>
      <button type="button" onClick={() => onMove(s.id, 1)} disabled={i === count - 1} className="h-11 w-9 rounded-full text-lg disabled:opacity-30 active:bg-lavender" aria-label={`Descendre ${s.name}`}>↓</button>
      <button type="button" onClick={() => onRemove(s.id)} className="h-11 w-9 rounded-full text-xl font-bold active:bg-lavender" aria-label={`Retirer ${s.name}`}>×</button>
    </Reorder.Item>
  );
}

export default function BookletBuilder({ catalog, initialTheme, initialName }: { catalog: BookletCatalog; initialTheme?: string; initialName?: string }) {
  const { add, setOpen } = useCart();
  // Couvertures, pages et prix : tout vient de l'admin (onglet « Livrets »). Suppléments et dernière page : onglet « Réglages ».
  const settings = useShopSettings();
  const { covers: COVERS, customCovers: CUSTOM_COVERS, sheets: SHEETS } = catalog;
  const categories = useMemo(() => categoriesOf(SHEETS), [SHEETS]);
  const coverById = (id: string) => COVERS.find((c) => c.id === id);
  const sheetById = (id: string) => SHEETS.find((s) => s.id === id);
  const [step, setStep] = useState(0);
  const [name, setName] = useState(initialName ?? "");
  const [noName, setNoName] = useState(false);
  const [gender, setGender] = useState<Gender>("mixte");
  const [pret, setPret] = useState(false);
  const [coverId, setCoverId] = useState<string | null>(() => COVERS.find((c) => c.theme === initialTheme)?.id ?? null);
  const [customTheme, setCustomTheme] = useState("");
  const [sheetIds, setSheetIds] = useState<string[]>([]);
  const [cat, setCat] = useState<string | null>(null);
  const [allGenders, setAllGenders] = useState(false);
  const [gift, setGift] = useState(false);
  const [needs, setNeeds] = useState("");
  const [preview, setPreview] = useState<Preview>(null);
  const [tray, setTray] = useState(false);
  const [done, setDone] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const top = useRef<HTMLDivElement>(null);
  const first = useRef(true);

  const showName = !noName;
  const nameForArt = noName ? "" : name;
  const covers = useMemo(() => (allGenders ? COVERS : COVERS.filter((c) => matchGender(c.gender, gender))), [COVERS, gender, allGenders]);
  const sheets = useMemo(
    () => SHEETS.filter((s) => (allGenders || matchGender(s.gender, gender)) && (!cat || s.category === cat)),
    [SHEETS, gender, allGenders, cat],
  );

  const cover = coverId ? coverById(coverId) : undefined;
  const custom = CUSTOM_COVERS.find((c) => c.id === coverId);
  const coverName = cover?.name ?? custom?.name ?? "";
  const coverPrice = cover?.price ?? custom?.price ?? 0;
  const coverImage = cover?.image ?? custom?.image;
  const coverTheme = cover?.theme ?? custom?.theme ?? THEMES[0].key;
  const chosen = sheetIds.map(sheetById).filter((s): s is NonNullable<typeof s> => !!s);
  const sheetsPrice = chosen.reduce((n, s) => n + s.price, 0);
  const total = coverPrice + sheetsPrice + (pret ? settings.readyToUseExtra : 0) + (gift ? settings.giftWrapPrice : 0);

  const canNext = step === 0 ? noName || name.trim().length > 0 : step === 1 ? !!coverId && !(custom?.askTheme && customTheme.trim().length === 0) : step === 2 ? chosen.length > 0 : true;
  const last = step === STEPS.length - 1;
  const barVisible = step >= 1 && step <= 2;

  const toggleSheet = (id: string) => setSheetIds((l) => (l.includes(id) ? l.filter((x) => x !== id) : [...l, id]));
  const move = (id: string, d: -1 | 1) =>
    setSheetIds((l) => {
      const i = l.indexOf(id);
      const j = i + d;
      if (i < 0 || j < 0 || j >= l.length) return l;
      const c = [...l];
      [c[i], c[j]] = [c[j], c[i]];
      return c;
    });

  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    heading.current?.focus({ preventScroll: true });
    const el = top.current;
    if (el && el.getBoundingClientRect().top < 70) el.scrollIntoView({ block: "start", behavior: "auto" });
  }, [step]);

  // La barre « Mon livret » (mobile) pousse le bouton « remonter ».
  useEffect(() => {
    document.body.toggleAttribute("data-cta", barVisible);
    return () => document.body.removeAttribute("data-cta");
  }, [barVisible]);

  // Echap ferme l'aperçu et le tiroir.
  useEffect(() => {
    if (!preview && !tray) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setPreview(null);
      setTray(false);
    };
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [preview, tray]);

  let say = "";
  let mood: Mood = "happy";
  if (step === 0) say = noName ? "D'accord, un livret sans prénom !" : name.trim() ? `Enchanté, ${name.trim()} !` : "Dis-moi comment il ou elle s'appelle !";
  if (step === 1) say = coverName ? `${coverName}, quel beau choix !` : "La couverture, c'est la première chose qu'il ou elle verra !";
  if (step === 2) {
    say = chosen.length === 0 ? "Ajoute les pages qu'il ou elle va adorer !" : chosen.length >= 5 ? "Waouh, un livret bien rempli !" : `${chosen.length} page${chosen.length > 1 ? "s" : ""} déjà, continue !`;
    if (chosen.length >= 5) mood = "wow";
  }
  if (step === 3) {
    say = done ? "Ajouté ! On s'occupe du reste." : "Il est presque prêt !";
    mood = done ? "party" : "wow";
  }

  const addToCart = () => {
    const t = THEMES.find((x) => x.key === coverTheme) ?? THEMES[0];
    const label = GENDERS.find((g) => g.key === gender)?.label;
    add({
      slug: "livret-sur-mesure", name: "Livret personnalisé", price: total, tint: t.tint, shape: t.shape,
      details: [
        `Prénom : ${noName ? "sans prénom" : name.trim()}`,
        `Genre : ${label}`,
        `Option : ${pret ? "prêt à l'emploi" : "standard"}`,
        `Couverture : ${coverName}${custom?.askTheme ? ` (${customTheme.trim()})` : ""}`,
        `Pages (${chosen.length}) : ${chosen.map((s) => s.name).join(", ")}`,
        ...(gift ? ["Emballage cadeau"] : []),
        ...(needs.trim() ? [`Précisions : ${needs.trim()}`] : []),
      ],
    });
    setDone(true);
    setOpen(true);
    setTimeout(() => setDone(false), 2500);
  };

  const flipPages: FlipPage[] = [
    { key: "cover", node: <CoverArt image={coverImage} theme={coverTheme} namePos={cover?.namePos ?? (coverImage ? "none" : "bottom")} name={nameForArt} showName={showName} className="!h-full !aspect-auto" /> },
    ...chosen.map((s) => ({ key: s.id, node: <SheetArt sheet={s} name={nameForArt} showName={showName} className="!h-full !aspect-auto" /> })),
    { key: "back", bg: TINT_HEX[settings.backTint], node: <div className="flex h-full flex-col items-center justify-center gap-3 p-6 text-center"><Logo className="h-28" />{settings.backText && <p className="font-display font-semibold">{settings.backText}</p>}</div> },
  ];

  const trayBody = (
    <div>
      <div className="flex items-center gap-3">
        <div className="w-16 shrink-0 overflow-hidden rounded-xl border-2 border-ink">
          <CoverArt image={coverImage} theme={coverTheme} namePos="none" name="" showName={false} />
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-sm text-ink-soft">Couverture</p>
          <p className="truncate font-bold">{coverName || "Pas encore choisie"}</p>
        </div>
        {coverPrice > 0 && <p className="font-bold">{euro(coverPrice)}</p>}
      </div>

      <p className="mb-2 mt-5 font-display font-bold">Pages ({chosen.length})</p>
      {chosen.length === 0 ? (
        <p className="text-sm text-ink-soft">Aucune page pour l&rsquo;instant.</p>
      ) : (
        <Reorder.Group as="ul" axis="y" values={sheetIds} onReorder={setSheetIds} className="space-y-2">
          {chosen.map((s, i) => (
            <TrayItem key={s.id} s={s} i={i} count={chosen.length} name={nameForArt} showName={showName} onMove={move} onRemove={toggleSheet} />
          ))}
        </Reorder.Group>
      )}

      <dl className="mt-5 space-y-1 border-t-2 border-ink pt-3 text-sm">
        <div className="flex justify-between"><dt>Couverture</dt><dd>{euro(coverPrice)}</dd></div>
        <div className="flex justify-between"><dt>Pages</dt><dd>{euro(sheetsPrice)}</dd></div>
        {pret && <div className="flex justify-between"><dt>Prêt à l&rsquo;emploi</dt><dd>{euro(settings.readyToUseExtra)}</dd></div>}
        {gift && <div className="flex justify-between"><dt>Emballage cadeau</dt><dd>{euro(settings.giftWrapPrice)}</dd></div>}
        <div className="flex justify-between pt-1 font-display text-xl font-bold"><dt>Total</dt><dd>{euro(total)}</dd></div>
      </dl>
    </div>
  );

  const previewItem = preview?.kind === "sheet" ? sheetById(preview.id) : undefined;
  const previewCover = preview?.kind === "cover" ? coverById(preview.id) : undefined;

  return (
    <div className="grid gap-8 pb-20 lg:grid-cols-[1fr_340px] lg:pb-0">
      <div>
        <div ref={top} className="mb-6 scroll-mt-20">
          <p className="mb-2 font-bold" aria-live="polite">Étape {step + 1} sur {STEPS.length} · {STEPS[step]}</p>
          <div className="flex gap-2" aria-hidden="true">
            {STEPS.map((s, i) => (
              <div key={s} className="h-3 flex-1 overflow-hidden rounded-full border-2 border-ink bg-white">
                <div className="h-full rounded-full bg-rose-deep transition-[width] duration-300 ease-out" style={{ width: i <= step ? "100%" : "0%" }} />
              </div>
            ))}
          </div>
        </div>

        <MascotBubble say={say} mood={mood} className="mb-4" />

        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (last) addToCart();
            else if (canNext) setStep(step + 1);
          }}
          className="sticker blob-c bg-white p-5 md:p-8"
        >
          <div key={step} className="fade-in">
              <h2 ref={heading} tabIndex={-1} className="mb-5 text-3xl font-bold outline-none md:text-4xl">{TITLES[step]}</h2>

              {step === 0 && (
                <div className="space-y-6">
                  <div>
                    <label htmlFor="b-name" className="mb-2 block text-lg font-bold">Prénom de l&rsquo;enfant</label>
                    <input id="b-name" className="field max-w-sm !text-xl" enterKeyHint="next" value={name} disabled={noName} maxLength={14} onChange={(e) => setName(e.target.value)} autoComplete="off" />
                    <label className="mt-2 flex min-h-[44px] items-center gap-3 font-semibold">
                      <input type="checkbox" className="h-5 w-5 accent-[#3E3560]" checked={noName} onChange={(e) => setNoName(e.target.checked)} />
                      Un livret sans prénom
                    </label>
                  </div>
                  <div>
                    <p className="mb-2 text-lg font-bold">Genre</p>
                    <div className="flex flex-wrap gap-2" role="group" aria-label="Genre">
                      {GENDERS.map((g) => <button key={g.key} type="button" className="chip" aria-pressed={gender === g.key} onClick={() => setGender(g.key)}>{g.label}</button>)}
                    </div>
                    <p className="mt-2 text-sm text-ink-soft">Sert à te proposer d&rsquo;abord les couvertures et fiches qui lui correspondent. Tu pourras tout voir.</p>
                  </div>
                  <fieldset>
                    <legend className="mb-2 text-lg font-bold">Option</legend>
                    <div className="grid gap-3 sm:grid-cols-2">
                      {([[false, "Standard", "Pages plastifiées, à découper et scratcher vous-même. Inclus."], [true, `Prêt à l'emploi (+${settings.readyToUseExtra} €)`, "Pièces découpées, plastifiées et scratchées. On ouvre, on joue."]] as const).map(([v, t, d]) => (
                        <label key={t} className={`sticker block cursor-pointer rounded-3xl p-4 transition-colors ${pret === v ? "bg-butter" : "bg-white"}`}>
                          <input type="radio" name="option" className="mr-2 accent-[#3E3560]" checked={pret === v} onChange={() => setPret(v)} />
                          <span className="font-display text-lg font-bold">{t}</span>
                          <span className="mt-1 block text-ink-soft">{d}</span>
                        </label>
                      ))}
                    </div>
                  </fieldset>
                </div>
              )}

              {step === 1 && (
                <div>
                  <ul className="grid grid-cols-2 gap-3 md:grid-cols-3 md:gap-4">
                    {covers.map((c) => (
                      <li key={c.id}>
                        <div className={`sticker flex h-full flex-col overflow-hidden rounded-3xl transition-colors ${coverId === c.id ? "bg-butter" : "bg-white"}`}>
                          <button type="button" aria-pressed={coverId === c.id} onClick={() => setCoverId(c.id)} className="block text-left">
                            <CoverArt image={c.image} theme={c.theme} namePos={c.namePos} name={nameForArt} showName={showName} />
                            <span className="block px-3 pt-2 font-display font-bold leading-tight">{c.name}</span>
                          </button>
                          <div className="mt-auto flex items-center justify-between px-3 pb-3 pt-1">
                            <span className="font-bold">{euro(c.price)}</span>
                            <button type="button" onClick={() => setPreview({ kind: "cover", id: c.id })} className="min-h-[44px] px-1 text-sm underline underline-offset-4">Aperçu</button>
                          </div>
                        </div>
                      </li>
                    ))}
                  </ul>
                  {gender !== "mixte" && (
                    <button type="button" className="mt-4 min-h-[44px] text-sm underline underline-offset-4" onClick={() => setAllGenders((v) => !v)}>
                      {allGenders ? "Revenir à mon genre" : "Voir toutes les couvertures"}
                    </button>
                  )}
                  {covers.length === 0 && CUSTOM_COVERS.length === 0 && <p className="text-lg">Aucune couverture n&rsquo;est proposée pour le moment.</p>}
                  {CUSTOM_COVERS.length > 0 && (
                    <>
                      <h3 className="mb-3 mt-8 text-xl font-bold">Ou une couverture sur mesure</h3>
                      <div className="grid gap-3 md:grid-cols-2">
                        {CUSTOM_COVERS.map((c) => (
                          <button key={c.id} type="button" aria-pressed={coverId === c.id} onClick={() => setCoverId(c.id)} className={`sticker flex items-center gap-3 rounded-3xl p-4 text-left transition-colors ${coverId === c.id ? "bg-butter" : "bg-white"}`}>
                            {c.image && <span className="w-14 shrink-0 overflow-hidden rounded-xl border-2 border-ink"><CoverArt image={c.image} theme={c.theme} namePos="none" name="" showName={false} /></span>}
                            <span className="min-w-0 flex-1">
                              <span className="flex items-center justify-between gap-2 font-display text-lg font-bold">{c.name}<span>{euro(c.price)}</span></span>
                              {c.desc && <span className="mt-1 block text-sm text-ink-soft">{c.desc}</span>}
                            </span>
                          </button>
                        ))}
                      </div>
                    </>
                  )}
                  {custom?.askTheme && (
                    <div className="mt-4">
                      <label htmlFor="b-theme" className="mb-1 block font-bold">Quel thème ?</label>
                      <input id="b-theme" className="field max-w-md" value={customTheme} onChange={(e) => setCustomTheme(e.target.value)} placeholder="Dinosaures, football, fées…" autoComplete="off" />
                    </div>
                  )}
                </div>
              )}

              {step === 2 && (
                <div>
                  <div className="-mx-1 mb-5 flex gap-2 overflow-x-auto px-1 py-1.5 md:flex-wrap" role="group" aria-label="Catégorie">
                    <button type="button" className="chip shrink-0" aria-pressed={cat === null} onClick={() => setCat(null)}>Toutes</button>
                    {categories.map((c) => <button key={c} type="button" className="chip shrink-0 whitespace-nowrap" aria-pressed={cat === c} onClick={() => setCat(cat === c ? null : c)}>{c}</button>)}
                  </div>
                  <ul className="grid grid-cols-2 gap-3 md:grid-cols-3 md:gap-4">
                    {sheets.map((s) => {
                      const on = sheetIds.includes(s.id);
                      const pos = sheetIds.indexOf(s.id) + 1;
                      return (
                        <li key={s.id}>
                          <div className={`sticker relative flex h-full flex-col overflow-hidden rounded-3xl transition-colors ${on ? "bg-mint" : "bg-white"}`}>
                            <button type="button" onClick={() => setPreview({ kind: "sheet", id: s.id })} className="block border-b-2 border-ink/15" aria-label={`Aperçu de ${s.name}`}>
                              <SheetArt sheet={s} name={nameForArt} showName={showName} />
                            </button>
                            {on && <span className="pop-in absolute right-2 top-2 z-10 flex h-8 w-8 items-center justify-center rounded-full border-2 border-ink bg-ink font-bold text-white">{pos}</span>}
                            <div className="flex flex-1 flex-col p-3">
                              <p className="font-display font-bold leading-tight">{s.name}</p>
                              <p className="mt-1 text-sm text-ink-soft">{s.category}</p>
                              <div className="mt-auto flex items-center justify-between gap-2 pt-3">
                                <span className="font-bold">{euro(s.price)}</span>
                                <button type="button" onClick={() => toggleSheet(s.id)} aria-pressed={on} className="btn !min-h-[44px] !px-3 !py-1 !text-sm">{on ? "Retirer" : "Ajouter"}</button>
                              </div>
                            </div>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                  {sheets.length === 0 && <p className="text-lg">{SHEETS.length === 0 ? "Aucune page n’est proposée pour le moment." : "Aucune page dans cette catégorie pour ce genre."}</p>}
                  {gender !== "mixte" && (
                    <button type="button" className="mt-4 min-h-[44px] text-sm underline underline-offset-4" onClick={() => setAllGenders((v) => !v)}>
                      {allGenders ? "Revenir à mon genre" : "Voir toutes les pages"}
                    </button>
                  )}
                </div>
              )}

              {step === 3 && (
                <div className="grid gap-8 md:grid-cols-[minmax(0,340px)_1fr]">
                  <Flipbook pages={flipPages} hint="Feuilletez votre livret tel qu'il sera." />
                  <div className="space-y-5">
                    <label className="flex min-h-[44px] items-center gap-3 font-semibold">
                      <input type="checkbox" className="h-5 w-5 accent-[#3E3560]" checked={gift} onChange={(e) => setGift(e.target.checked)} />
                      Emballage cadeau (+{euro(settings.giftWrapPrice)})
                    </label>
                    <div>
                      <label htmlFor="b-needs" className="mb-1 block font-bold">Un mot pour nous ? <span className="font-normal text-ink-soft">(facultatif)</span></label>
                      <textarea id="b-needs" rows={3} className="field" value={needs} onChange={(e) => setNeeds(e.target.value)} placeholder="Ses passions, ce qui l'aide à se concentrer…" />
                    </div>
                    <dl className="divide-y-2 divide-ink/10 rounded-3xl border-2 border-ink px-4 py-1">
                      {([[0, "Prénom", noName ? "Sans prénom" : name.trim()], [0, "Option", pret ? "Prêt à l'emploi" : "Standard"], [1, "Couverture", coverName], [2, "Pages", `${chosen.length}`]] as [number, string, string][]).map(([s, k, v]) => (
                        <div key={k} className="flex items-center justify-between gap-3 py-2">
                          <div><dt className="text-sm text-ink-soft">{k}</dt><dd className="font-semibold">{v}</dd></div>
                          <button type="button" onClick={() => setStep(s)} className="min-h-[44px] px-2 text-sm underline underline-offset-4">Modifier</button>
                        </div>
                      ))}
                    </dl>
                  </div>
                </div>
              )}
          </div>

          <div className="mt-8 flex flex-wrap items-center justify-between gap-3 max-lg:[&_.btn]:flex-1 lg:[&_.btn]:flex-none">
            {step > 0 ? <button type="button" onClick={() => setStep(step - 1)} className="btn btn-soft">Retour</button> : <span />}
            {last ? (
              <motion.button type="submit" animate={done ? { scale: [1, 1.06, 1] } : {}} className="btn w-full sm:w-auto">
                {done ? "Ajouté au panier !" : `Ajouter au panier · ${euro(total)}`}
              </motion.button>
            ) : (
              <button type="submit" className="btn disabled:cursor-not-allowed disabled:opacity-50" disabled={!canNext}>Continuer</button>
            )}
          </div>
          {!canNext && (
            <p className="mt-3 text-sm text-ink-soft">
              {step === 0 ? "Écris un prénom, ou coche « sans prénom »." : step === 1 ? (custom?.askTheme ? "Indique le thème de la couverture." : "Choisis une couverture.") : "Ajoute au moins une page."}
            </p>
          )}
        </form>
      </div>

      {/* Bureau : colonne « Mon livret » */}
      <aside className="hidden lg:block lg:sticky lg:top-6 lg:max-h-[calc(100vh-3rem)] lg:self-start lg:overflow-y-auto" aria-label="Mon livret">
        <div className="sticker blob-c bg-white p-5">
          <p className="mb-3 font-display text-xl font-bold">Mon livret</p>
          {trayBody}
        </div>
      </aside>

      {/* Mobile : barre collée + tiroir */}
      <AnimatePresence>
        {barVisible && (
          <motion.div
            className="fixed inset-x-0 bottom-0 z-40 flex items-center gap-3 border-t-[3px] border-ink bg-white px-4 pt-3 lg:hidden"
            style={{ paddingBottom: "max(0.75rem, env(safe-area-inset-bottom))" }}
            initial={{ y: "100%" }} animate={{ y: 0 }} exit={{ y: "100%" }} transition={SLIDE}
          >
            <button type="button" onClick={() => setTray(true)} className="min-w-0 flex-1 py-1 text-left" aria-label="Voir mon livret">
              <span className="block font-display font-bold leading-tight">Mon livret ▴</span>
              <span className="block truncate text-sm text-ink-soft">{chosen.length} page{chosen.length > 1 ? "s" : ""} · {euro(total)}</span>
            </button>
            <button type="button" disabled={!canNext} onClick={() => setStep(step + 1)} className="btn !min-h-[48px] shrink-0 !px-6 disabled:cursor-not-allowed disabled:opacity-50" aria-label="Étape suivante">Suivant</button>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {tray && (
          <>
            <motion.div className="fixed inset-0 z-[70] bg-ink/40 lg:hidden" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }} onClick={() => setTray(false)} aria-hidden="true" />
            <motion.div role="dialog" aria-modal="true" aria-label="Mon livret" className="fixed inset-x-0 bottom-0 z-[80] max-h-[85dvh] overflow-y-auto overscroll-contain rounded-t-[32px] border-t-[3px] border-ink bg-page p-5 will-change-transform lg:hidden" style={{ paddingBottom: "max(1.25rem, env(safe-area-inset-bottom))" }} initial={{ y: "100%" }} animate={{ y: 0 }} exit={{ y: "100%" }} transition={SLIDE}>
              <div className="mb-3 flex items-center justify-between"><p className="font-display text-xl font-bold">Mon livret</p><button type="button" onClick={() => setTray(false)} className="flex h-11 w-11 items-center justify-center rounded-full bg-white text-xl font-bold" aria-label="Fermer">×</button></div>
              {trayBody}
            </motion.div>
          </>
        )}
      </AnimatePresence>

      {/* Aperçu en grand */}
      <AnimatePresence>
        {(previewItem || previewCover) && (
          <motion.div className="fixed inset-0 z-[85] flex items-center justify-center bg-ink/60 p-4" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.18 }} exit={{ opacity: 0 }} onClick={() => setPreview(null)} role="dialog" aria-modal="true" aria-label="Aperçu">
            <motion.div className="sticker max-h-[90dvh] w-full max-w-sm overflow-y-auto overscroll-contain rounded-[28px] bg-white" initial={{ scale: 0.94, y: 12 }} animate={{ scale: 1, y: 0 }} exit={{ scale: 0.96, opacity: 0 }} transition={{ duration: 0.2, ease: "easeOut" }} onClick={(e) => e.stopPropagation()}>
              {previewItem && <SheetArt sheet={previewItem} name={nameForArt} showName={showName} />}
              {previewCover && <CoverArt image={previewCover.image} theme={previewCover.theme} namePos={previewCover.namePos} name={nameForArt} showName={showName} />}
              <div className="flex items-center justify-between gap-3 p-4">
                <p className="font-display text-lg font-bold">{previewItem?.name ?? previewCover?.name}</p>
                <button type="button" autoFocus onClick={() => setPreview(null)} className="btn btn-soft !min-h-[44px] !px-4">Fermer</button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

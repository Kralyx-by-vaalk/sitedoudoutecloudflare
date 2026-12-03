import Image from "next/image";
import { ShapeArt, Sun } from "./Art";
import { SITE } from "@/lib/site";
import type { Sheet } from "@/lib/booklet";
import type { Shape } from "@/lib/themes";

const COLORS = ["#F7A8C6", "#AEC6FF", "#9DE49A", "#FFD5B8", "#FFE27A", "#E0D8FA"];
const tile = "flex items-center justify-center font-display font-bold";
const POS = { top: "top-[5%]", bottom: "bottom-[5%]", center: "top-1/2 -translate-y-1/2", none: "" } as const;

function Body({ sheet, name }: { sheet: Sheet; name: string }) {
  const grid = (cols: number, gap = "3cqw") => ({ display: "grid", gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`, gap } as const);
  switch (sheet.id) {
    case "prenom": {
      const letters = (name.trim() || "Prénom").toUpperCase().slice(0, 14).split("");
      return (
        <div className="flex flex-wrap justify-center gap-[2.5cqw]">
          {letters.map((l, i) => (
            <span key={i} className={`${tile} rounded-[2cqw] border-2 border-ink`} style={{ width: "17cqw", height: "22cqw", fontSize: "13cqw", background: COLORS[i % COLORS.length] }}>{l}</span>
          ))}
        </div>
      );
    }
    case "nombres":
    case "nombres-ballons":
      return (
        <div style={grid(5)}>
          {Array.from({ length: 10 }, (_, i) => (
            <span key={i} className={`${tile} aspect-square rounded-full border-2 border-ink ${sheet.id === "nombres" ? "rounded-[2cqw]" : ""}`} style={{ fontSize: "9cqw", background: COLORS[i % COLORS.length] }}>{i + 1}</span>
          ))}
        </div>
      );
    case "alphabet":
      return (
        <div style={grid(5)}>
          {"ABCDEFGHIJ".split("").map((l, i) => (
            <span key={l} className={`${tile} aspect-square rounded-[2cqw] border-2 border-ink`} style={{ fontSize: "9cqw", background: COLORS[i % COLORS.length] }}>{l}</span>
          ))}
        </div>
      );
    case "formes":
    case "couleurs":
    case "velos": {
      const shapes: Shape[] = ["star", "heart", "drop", "moon", "cloud", "flower"];
      return (
        <div style={grid(3, "4cqw")}>
          {shapes.map((s, i) => (
            <div key={s} className="flex aspect-square items-center justify-center rounded-[3cqw]" style={{ background: sheet.id === "formes" ? "transparent" : COLORS[i % COLORS.length] }}>
              <ShapeArt shape={s} face={false} fill={sheet.id === "formes" ? "none" : "#fff"} className="w-[70%]" />
            </div>
          ))}
        </div>
      );
    }
    case "emotions":
      return <div style={grid(2, "4cqw")}>{(["heart", "star", "drop", "cloud"] as Shape[]).map((s) => <ShapeArt key={s} shape={s} className="mx-auto w-[80%]" />)}</div>;
    case "meteo":
      return (
        <div style={grid(2, "4cqw")} className="items-center">
          <Sun className="mx-auto w-[80%]" />
          <ShapeArt shape="cloud" className="mx-auto w-[80%]" />
          <ShapeArt shape="drop" className="mx-auto w-[70%]" />
          <ShapeArt shape="bolt" className="mx-auto w-[70%]" />
        </div>
      );
    case "routine":
    case "jours":
      return (
        <div className="space-y-[4cqw]">
          {[0, 1, 2].map((i) => (
            <div key={i} className="flex items-center gap-[4cqw]">
              <ShapeArt shape={(["moon", "star", "cloud"] as Shape[])[i]} className="w-[18cqw]" />
              <span className="h-[14cqw] flex-1 rounded-full border-[3px] border-dashed border-ink/40" />
            </div>
          ))}
        </div>
      );
    case "hello":
      return (
        <div className="space-y-[3cqw] text-center">
          {["Bonjour", "Hello", "Ciao", "Hola"].map((w, i) => (
            <p key={w} className="rounded-full border-2 border-ink font-display font-bold" style={{ fontSize: "8cqw", background: COLORS[i % COLORS.length], padding: "1.5cqw 4cqw" }}>{w}</p>
          ))}
        </div>
      );
    default:
      return <div style={grid(3, "4cqw")}>{[0, 1, 2, 3, 4, 5].map((i) => <ShapeArt key={i} shape={sheet.shape} className="w-[80%]" />)}</div>;
  }
}

/** Page du livret : image fournie (avec le prénom écrit par-dessus si la page est personnalisée), ou dessin de remplacement. */
export default function SheetArt({ sheet, name, showName = true, className = "" }: { sheet: Sheet; name: string; showName?: boolean; className?: string }) {
  const label = showName ? name.trim() || "Son prénom" : "";
  const onImage = sheet.personalized && sheet.namePos !== "none" && label;
  return (
    <div className={`relative aspect-[3/4] w-full overflow-hidden bg-white [container-type:inline-size] ${className}`}>
      {sheet.image ? (
        <>
          <Image src={sheet.image} alt="" fill sizes="(min-width: 1024px) 25vw, 50vw" className="object-contain" />
          {onImage && (
            <span className={`absolute inset-x-[6%] text-center font-display font-bold leading-tight ${POS[sheet.namePos]}`} style={{ fontSize: "9cqw" }}>
              <span className="inline-block max-w-full break-words rounded-full border-2 border-ink bg-white/90 px-[4cqw] py-[1.2cqw]">{label}</span>
            </span>
          )}
        </>
      ) : (
        <div className="flex h-full flex-col p-[7cqw]">
          <p className="text-center font-display font-bold leading-tight" style={{ fontSize: "9cqw" }}>{sheet.name}</p>
          <div className="flex flex-1 items-center justify-center"><div className="w-full"><Body sheet={sheet} name={showName ? name : ""} /></div></div>
          <p className="text-right text-ink-soft" style={{ fontSize: "4cqw" }}>{SITE.name}</p>
        </div>
      )}
    </div>
  );
}

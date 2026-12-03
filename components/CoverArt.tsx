import Image from "next/image";
import { ShapeArt } from "./Art";
import { TINT_HEX, themeByKey } from "@/lib/themes";

type Props = { image?: string; theme: string; namePos?: "top" | "bottom" | "center" | "none"; name: string; showName?: boolean; className?: string };

const POS = { top: "top-[6%]", bottom: "bottom-[6%]", center: "top-1/2 -translate-y-1/2", none: "" } as const;

/** Couverture de livret : image fournie, ou dessin de remplacement. Le prénom est écrit par-dessus. */
export default function CoverArt({ image, theme, namePos = "bottom", name, showName = true, className = "" }: Props) {
  const t = themeByKey(theme);
  const label = showName ? name.trim() || "Son prénom" : "";
  return (
    <div className={`relative aspect-[3/4] w-full overflow-hidden [container-type:inline-size] ${className}`} style={{ background: TINT_HEX[t.tint] }}>
      {image ? (
        <Image src={image} alt="" fill sizes="(min-width: 1024px) 25vw, 50vw" className="object-cover" />
      ) : (
        <div className="absolute inset-0 flex items-center justify-center pb-[14cqw]" aria-hidden="true">
          <ShapeArt shape={t.shape} className="w-[52%] -rotate-6" />
        </div>
      )}
      {label && namePos !== "none" && (
        <span className={`absolute inset-x-[6%] text-center font-display font-bold leading-tight ${POS[namePos]}`} style={{ fontSize: "8.5cqw" }}>
          <span className="inline-block max-w-full break-words rounded-full border-2 border-ink bg-white/90 px-[4cqw] py-[1.2cqw]">Livret de {label}</span>
        </span>
      )}
    </div>
  );
}

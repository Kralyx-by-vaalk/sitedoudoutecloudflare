import { ShapeArt, Sparkle } from "./Art";
import { TINT_HEX, type Shape, type Tint } from "@/lib/themes";

/** Vignette illustrée : sert tant qu'il n'y a pas de vraies photos produit. À placer dans un parent `group`. */
export default function ProductArt({ tint, shape, className = "" }: { tint: Tint; shape: Shape; className?: string }) {
  return (
    <div className={`relative flex items-center justify-center overflow-hidden ${className}`} style={{ background: TINT_HEX[tint] }}>
      <span aria-hidden="true" className="absolute -left-[12%] -top-[18%] h-[60%] w-[60%] rounded-full bg-white/45" />
      <span aria-hidden="true" className="absolute -bottom-[22%] -right-[10%] h-[65%] w-[65%] rounded-full bg-white/35" />
      <Sparkle className="art-spark absolute right-[14%] top-[14%] h-[14%] w-[14%]" />
      <Sparkle className="art-spark absolute bottom-[16%] left-[12%] h-[10%] w-[10%]" fill="#fff" />
      <ShapeArt shape={shape} className="art-main relative h-[58%] w-[58%] -rotate-3" />
    </div>
  );
}

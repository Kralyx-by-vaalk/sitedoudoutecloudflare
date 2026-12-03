import type { Shape } from "@/lib/themes";

const INK = "#3E3560";

export function Cloud({ className = "", fill = "#fff" }: { className?: string; fill?: string }) {
  return (
    <svg viewBox="0 0 200 100" className={className} aria-hidden="true" fill={fill} stroke={INK} strokeWidth="3" strokeLinejoin="round">
      <path d="M30 82C8 82 6 52 30 50 30 27 62 20 76 38 86 16 124 16 130 42 156 32 178 54 164 72 162 80 156 82 150 82Z" />
    </svg>
  );
}

export function Sun({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 120 120" className={className} aria-hidden="true">
      <g className="sun-spin" style={{ transformOrigin: "60px 60px" }} stroke={INK} strokeWidth="4" strokeLinecap="round">
        {Array.from({ length: 10 }).map((_, i) => (
          <line key={i} x1="60" y1="8" x2="60" y2="22" transform={`rotate(${i * 36} 60 60)`} />
        ))}
      </g>
      <circle cx="60" cy="60" r="28" fill="#FFE27A" stroke={INK} strokeWidth="4" />
      <circle cx="51" cy="56" r="3" fill={INK} />
      <circle cx="69" cy="56" r="3" fill={INK} />
      <path d="M52 68q8 7 16 0" fill="none" stroke={INK} strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}

export function Sparkle({ className = "", fill = "#FFE27A" }: { className?: string; fill?: string }) {
  return (
    <svg viewBox="0 0 40 40" className={className} aria-hidden="true">
      <path d="M20 3c1.5 10 7 15.5 17 17-10 1.5-15.5 7-17 17-1.5-10-7-15.5-17-17 10-1.5 15.5-7 17-17Z" fill={fill} stroke={INK} strokeWidth="2.5" strokeLinejoin="round" />
    </svg>
  );
}

export function Hills({ className = "" }: { className?: string }) {
  const s = { stroke: INK, strokeWidth: 3, vectorEffect: "non-scaling-stroke" as const };
  return (
    <svg viewBox="0 0 1440 220" preserveAspectRatio="none" className={className} aria-hidden="true">
      <path d="M0 120C240 40 480 40 720 110 960 180 1200 60 1440 110V220H0Z" fill="#B9ECB3" {...s} />
      <path d="M0 160C300 100 520 120 760 160 1000 200 1220 110 1440 150V220H0Z" fill="#C9F0C4" {...s} />
      <path d="M0 197C320 152 640 192 900 182 1120 174 1300 152 1440 187V220H0Z" fill="#E4F8E1" {...s} />
    </svg>
  );
}

const SHAPES: Record<Shape, React.ReactNode> = {
  star: <path d="M50 8l12 27 29 3-22 20 7 29-26-15-26 15 7-29-22-20 29-3z" />,
  moon: <path d="M70 12A40 40 0 1 0 88 62 32 32 0 0 1 70 12Z" />,
  cloud: <path d="M24 74a16 16 0 0 1 2-31 23 23 0 0 1 43-5 19 19 0 0 1 7 36Z" />,
  heart: <path d="M50 86C8 56 14 18 38 18c8 0 12 5 12 11 0-6 4-11 12-11 24 0 30 38-12 68Z" />,
  flower: (
    <g>
      {[0, 72, 144, 216, 288].map((r) => (
        <circle key={r} cx="50" cy="27" r="16" transform={`rotate(${r} 50 50)`} />
      ))}
      <circle cx="50" cy="50" r="12" fill="#FFE27A" />
    </g>
  ),
  drop: <path d="M50 10C30 38 22 52 22 64a28 28 0 0 0 56 0c0-12-8-26-28-54Z" />,
  bolt: <path d="M58 8 22 56h24l-6 36 38-50H54Z" />,
  leaf: (
    <g>
      <path d="M18 82C12 40 40 14 86 14c0 46-26 72-68 68Z" />
      <path d="M18 82 58 42" fill="none" />
    </g>
  ),
};

const FACE: Record<Shape, [number, number, number]> = {
  star: [50, 54, 1], moon: [40, 52, 0.55], cloud: [50, 58, 0.9], heart: [50, 50, 1],
  flower: [50, 50, 0.55], drop: [50, 64, 0.95], bolt: [46, 50, 0.5], leaf: [54, 50, 0.9],
};

function Face({ shape }: { shape: Shape }) {
  const [cx, cy, sc] = FACE[shape];
  return (
    <g transform={`translate(${cx} ${cy}) scale(${sc}) translate(-50 -52)`} stroke="none">
      <g className="blink"><circle cx="40" cy="50" r="3.6" fill={INK} /><circle cx="60" cy="50" r="3.6" fill={INK} /></g>
      <circle cx="33" cy="58" r="4.5" fill="#F7A8C6" opacity=".75" />
      <circle cx="67" cy="58" r="4.5" fill="#F7A8C6" opacity=".75" />
      <path d="M44 58q6 7 12 0" fill="none" stroke={INK} strokeWidth="3" strokeLinecap="round" />
    </g>
  );
}

export function ShapeArt({ shape, className = "", fill = "#fff", face = true }: { shape: Shape; className?: string; fill?: string; face?: boolean }) {
  return (
    <svg viewBox="0 0 100 100" className={className} aria-hidden="true" fill={fill} stroke={INK} strokeWidth="3.5" strokeLinejoin="round" strokeLinecap="round">
      {SHAPES[shape]}
      {face && <Face shape={shape} />}
    </svg>
  );
}

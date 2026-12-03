import type { ReactNode } from "react";

export type Tone = "page" | "sky" | "rose" | "mint" | "butter" | "lavender" | "peach";

const BG: Record<Tone, string> = {
  page: "bg-page",
  sky: "bg-sky",
  rose: "bg-rose",
  mint: "bg-mint",
  butter: "bg-butter",
  lavender: "bg-lavender",
  peach: "bg-peach",
};
const HEX: Record<Tone, string> = {
  page: "#EEF5FF",
  sky: "#D0DEFF",
  rose: "#F9CFE0",
  mint: "#C9F0C4",
  butter: "#FFEDB3",
  lavender: "#E0D8FA",
  peach: "#FFD5B8",
};

/** Un « lieu » du monde : une bande colorée dont le bord supérieur ondule vers la bande précédente. */
export default function Scene({
  tone,
  wave = true,
  id,
  className = "",
  labelledBy,
  children,
}: {
  tone: Tone;
  wave?: boolean;
  id?: string;
  className?: string;
  labelledBy?: string;
  children: ReactNode;
}) {
  return (
    <section id={id} aria-labelledby={labelledBy} className={`relative ${BG[tone]} ${className}`}>
      {wave && (
        <svg
          viewBox="0 0 1440 70"
          preserveAspectRatio="none"
          aria-hidden="true"
          className="pointer-events-none absolute left-0 top-0 h-[44px] w-full -translate-y-[98%] md:h-[70px]"
        >
          <path d="M0 38C200 80 420 0 720 34 1000 66 1220 6 1440 38V70H0Z" fill={HEX[tone]} />
        </svg>
      )}
      <div className="mx-auto max-w-6xl px-5 py-16 md:py-24">{children}</div>
    </section>
  );
}

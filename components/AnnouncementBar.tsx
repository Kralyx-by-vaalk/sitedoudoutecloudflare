// Petits nuages pastel entre les messages (clin d'œil à la mascotte).
const TINTS = ["#F9CFE0", "#D0DEFF", "#C9F0C4", "#FFEDB3"];
function MiniCloud({ fill }: { fill: string }) {
  return (
    <svg viewBox="0 12 190 86" className="h-4 w-8" aria-hidden="true">
      <path d="M30 92C6 92 4 58 30 56 30 30 64 22 80 42 90 16 132 16 138 46 166 36 190 60 174 82 172 90 166 92 160 92Z" fill={fill} stroke={fill} strokeWidth="6" strokeLinejoin="round" />
    </svg>
  );
}

export default function AnnouncementBar({ freeFrom }: { freeFrom: number | null }) {
  const msgs = [...(freeFrom !== null ? [`Livraison offerte dès ${freeFrom} €`] : []), "Chaque livret porte son prénom", "Préparé à la main, avec amour", "Pages plastifiées, prêtes pour les petites mains"];
  const row = (hidden: boolean) => (
    <ul className="flex shrink-0 items-center gap-10 pr-10" aria-hidden={hidden || undefined}>
      {msgs.map((m, i) => <li key={m} className="flex items-center gap-10 whitespace-nowrap">{m}<MiniCloud fill={TINTS[i % TINTS.length]} /></li>)}
    </ul>
  );
  return (
    <div className="marquee overflow-hidden bg-ink py-2 text-sm font-bold text-white" style={{ "--dur": "35s" } as React.CSSProperties}>
      <div className="marquee-track">{row(false)}{row(true)}</div>
    </div>
  );
}

// Affiché tout de suite pendant qu'une page se prépare : trois pastilles aux couleurs du logo.
export default function Loading() {
  const dots = ["#FF70B8", "#AEC6FF", "#9DE49A"];
  return (
    <div className="flex min-h-[50vh] items-center justify-center" role="status" aria-live="polite">
      <span className="sr-only">Chargement…</span>
      <div className="flex gap-3" aria-hidden="true">
        {dots.map((c, i) => (
          <span key={c} className="h-5 w-5 animate-bounce rounded-full border-[2.5px] border-ink" style={{ background: c, animationDelay: `${i * 0.12}s` }} />
        ))}
      </div>
    </div>
  );
}

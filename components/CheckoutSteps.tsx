const STEPS = ["Panier", "Identification", "Livraison", "Récapitulatif", "Paiement"] as const;

/** Fil d'Ariane de la commande. current = index de l'étape en cours (0 = panier … 4 = paiement). */
export default function CheckoutSteps({ current, onGo }: { current: number; onGo?: (i: number) => void }) {
  return (
    <ol className="mb-8 flex items-center justify-between gap-1 sm:justify-start sm:gap-3" aria-label="Étapes de la commande">
      {STEPS.map((label, i) => {
        const done = i < current;
        const active = i === current;
        const dot = (
          <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full border-2 border-ink font-display font-bold ${active ? "bg-butter" : done ? "bg-mint" : "bg-white"}`}>
            {done ? "✓" : i + 1}
          </span>
        );
        return (
          <li key={label} className="flex items-center gap-2" aria-current={active ? "step" : undefined}>
            {done && onGo ? (
              <button type="button" onClick={() => onGo(i)} className="flex min-h-[44px] items-center gap-2" aria-label={`Revenir à l'étape ${label}`}>
                {dot}
                <span className="hidden font-bold underline underline-offset-2 sm:inline">{label}</span>
              </button>
            ) : (
              <>
                {dot}
                <span className={`${active ? "inline" : "hidden sm:inline"} font-bold ${active ? "" : "text-ink-soft"}`}>{label}</span>
              </>
            )}
            {i < STEPS.length - 1 && <span className="hidden h-0.5 w-5 bg-ink/30 sm:block" aria-hidden="true" />}
          </li>
        );
      })}
    </ol>
  );
}

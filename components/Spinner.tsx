/** Petit rond qui tourne (prend la couleur du texte). */
export default function Spinner({ className = "" }: { className?: string }) {
  return <span aria-hidden="true" className={`spinner ${className}`} />;
}

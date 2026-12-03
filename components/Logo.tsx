import { SITE } from "@/lib/site";

/** Logo de la marque (public/logo.svg). Le texte est dans l'image : l'alt porte le nom. */
export default function Logo({ className = "", priority = false }: { className?: string; priority?: boolean }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img src="/logo.svg" alt={SITE.name} width={1460} height={1122} className={`w-auto ${className}`} {...(priority ? { fetchPriority: "high" as const } : { loading: "lazy" as const })} />
  );
}

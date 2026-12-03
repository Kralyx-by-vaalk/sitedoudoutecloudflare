// Tout ce qui change d'une marque à l'autre est ici.
export const SITE = {
  name: "L'univers d'Eden",
  tagline: "Des livrets et des jeux qui portent son prénom",
  description:
    "Livrets d'activités personnalisés, jeux éducatifs et affiches de routine pour enfants. Choisissez l'univers, on prépare le reste.",
  email: "bonjour@exemple.fr", // à remplacer : reçoit les demandes du formulaire
  url: "https://exemple.fr",
  freeShippingFrom: 70, // forfait de secours, utilisé seulement si aucun transporteur n'est actif dans /admin > Livraison
  baseBookletPrice: 26, // prix indicatif à ajuster
  readyToUseExtra: 4, // valeur de départ : se règle ensuite dans /admin > Tarifs
  giftWrapPrice: 2, // valeur de départ : se règle ensuite dans /admin > Tarifs
  shippingFee: 5, // frais de port sous le seuil de livraison offerte (forfait provisoire, avant le compte Mondial Relay)
  orderSimulation: process.env.NEXT_PUBLIC_ORDER_SIMULATION !== "false", // true = commande simulée. Mettre NEXT_PUBLIC_ORDER_SIMULATION=false pour payer via Stripe.
  stripeTestBanner: process.env.NEXT_PUBLIC_STRIPE_TEST === "true", // affiche un rappel « mode test » + la carte de test dans la commande
  social: {
    instagram: "https://www.instagram.com/",
    facebook: "https://www.facebook.com/",
    tiktok: "https://www.tiktok.com/",
  },
} as const;

export const NAV = [
  { href: "/collections/tout", label: "Boutique" },
  { href: "/collections/livrets", label: "Livrets" },
  { href: "/collections/jeux", label: "Jeux & affiches" },
  { href: "/collections/accessoires", label: "Accessoires" },
  { href: "/atelier", label: "Créer mon livret" },
  { href: "/a-propos", label: "Notre histoire" },
  { href: "/contact", label: "Contact" },
] as const;

export const LEGAL = [
  { slug: "mentions-legales", label: "Mentions légales" },
  { slug: "conditions-generales-de-vente", label: "Conditions générales de vente" },
  { slug: "confidentialite", label: "Confidentialité" },
  { slug: "livraison", label: "Livraison" },
  { slug: "remboursement", label: "Remboursement" },
] as const;

export const MASCOT = { name: "Pompon" } as const; // la mascotte-nuage : son prénom apparaît partout sur le site

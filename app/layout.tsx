import type { Metadata, Viewport } from "next";
import { Fredoka, Nunito } from "next/font/google";
import AnnouncementBar from "@/components/AnnouncementBar";
import Header from "@/components/Header";
import Providers from "@/components/Providers";
import BackToTop from "@/components/BackToTop";
import ScrollProgress from "@/components/ScrollProgress";
import Footer from "@/components/Footer";
import Chrome from "@/components/Chrome";
import ShopSettingsProvider from "@/components/ShopSettings";
import { freeShippingThreshold } from "@/lib/shipping";
import { SITE } from "@/lib/site";
import { getSettings, getShipping } from "@/lib/store";
import "./globals.css";

const display = Fredoka({ subsets: ["latin"], variable: "--font-display", display: "swap" });
const body = Nunito({ subsets: ["latin"], variable: "--font-body", display: "swap" });

export const metadata: Metadata = {
  metadataBase: new URL(SITE.url),
  title: { default: `${SITE.name} · ${SITE.tagline}`, template: `%s · ${SITE.name}` },
  description: SITE.description,
  openGraph: { title: SITE.name, description: SITE.description, type: "website", locale: "fr_FR" },
};

// viewport-fit=cover : permet aux barres collées en bas de respecter l'encoche / la barre d'accueil des téléphones.
export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#D0DEFF",
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const [shipping, settings] = await Promise.all([getShipping(), getSettings()]);
  const freeFrom = freeShippingThreshold(shipping, SITE.freeShippingFrom);
  return (
    <html lang="fr" className={`${display.variable} ${body.variable}`}>
      <body className="relative">
        {/* Sans JavaScript, les blocs « apparition au défilement » restent visibles */}
        <noscript><style>{".reveal{opacity:1!important;transform:none!important}"}</style></noscript>
        <svg width="0" height="0" className="absolute" aria-hidden="true" focusable="false">
          <filter id="wobble" x="-5%" y="-5%" width="110%" height="110%">
            <feTurbulence type="fractalNoise" baseFrequency="0.03" numOctaves="2" seed="4" result="n" />
            <feDisplacementMap in="SourceGraphic" in2="n" scale="4" />
          </filter>
        </svg>
        <ScrollProgress />
        <ShopSettingsProvider freeFrom={freeFrom} settings={settings}>
        <Providers>
          <a href="#contenu" className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-[90] focus:rounded-full focus:bg-white focus:px-4 focus:py-2">
            Aller au contenu
          </a>
          <Chrome><AnnouncementBar freeFrom={freeFrom} /><Header /></Chrome>
          <main id="contenu" tabIndex={-1} className="outline-none">{children}</main>
          <Chrome><Footer freeFrom={freeFrom} /><BackToTop /></Chrome>
        </Providers>
        </ShopSettingsProvider>
      </body>
    </html>
  );
}

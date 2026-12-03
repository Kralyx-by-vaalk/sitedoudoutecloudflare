// Les images du catalogue sont dans Supabase Storage : on autorise son domaine pour next/image.
const supabaseHost = process.env.NEXT_PUBLIC_SUPABASE_URL ? new URL(process.env.NEXT_PUBLIC_SUPABASE_URL).hostname : null;

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // Garde les pages déjà vues en mémoire côté navigateur : retour en arrière et pages dynamiques (atelier, contact) instantanés.
  experimental: { staleTimes: { dynamic: 60, static: 300 } },
  images: {
    remotePatterns: supabaseHost ? [{ protocol: "https", hostname: supabaseHost, pathname: "/storage/v1/object/public/**" }] : [],
  },
};
export default nextConfig;

// Démarre la connexion avec Google : redirige vers Google (via Supabase), qui revient sur /auth/callback.
// Le fournisseur Google (ID client + secret) se configure dans Supabase > Authentication > Sign In / Providers.
import { NextResponse } from "next/server";
import { authClient } from "@/lib/supabase-auth";
import { supabaseConfigured } from "@/lib/supabase";

export const runtime = "nodejs";

export async function GET(req: Request) {
  const url = new URL(req.url);
  let next = url.searchParams.get("next") ?? "/compte";
  if (!next.startsWith("/") || next.startsWith("//")) next = "/compte";
  const back = (e: string) => NextResponse.redirect(new URL(`/compte?erreur=${e}`, url.origin));
  if (!supabaseConfigured) return back("indisponible");
  try {
    const sb = await authClient();
    const { data, error } = await sb.auth.signInWithOAuth({ provider: "google", options: { redirectTo: `${url.origin}/auth/callback?next=${encodeURIComponent(next)}` } });
    if (error || !data.url) {
      console.error("Supabase Google OAuth error", error?.status, error?.code, error?.message);
      return back("google");
    }
    return NextResponse.redirect(data.url);
  } catch (e) {
    console.error("Google OAuth start failed", e);
    return back("google");
  }
}

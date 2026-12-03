// Retour des liens reçus par e-mail (confirmation d'inscription, mot de passe oublié) : échange le code contre une session.
import { NextResponse } from "next/server";
import { authClient } from "@/lib/supabase-auth";
import { supabaseConfigured } from "@/lib/supabase";

export const runtime = "nodejs";

export async function GET(req: Request) {
  const url = new URL(req.url);
  const code = url.searchParams.get("code");
  let next = url.searchParams.get("next") ?? "/compte";
  if (!next.startsWith("/") || next.startsWith("//")) next = "/compte";
  if (code && supabaseConfigured) {
    try {
      const { error } = await (await authClient()).auth.exchangeCodeForSession(code);
      if (error) {
        console.error("Supabase exchangeCodeForSession error", error.status, error.code, error.message);
        return NextResponse.redirect(new URL("/compte?erreur=lien", url.origin));
      }
    } catch {
      return NextResponse.redirect(new URL("/compte?erreur=lien", url.origin));
    }
  }
  if (url.searchParams.get("error")) return NextResponse.redirect(new URL("/compte?erreur=google", url.origin)); // refus ou échec côté Google
  return NextResponse.redirect(new URL(next, url.origin));
}

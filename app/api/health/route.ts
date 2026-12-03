// Diagnostic temporaire : indique si les variables sont présentes sur le Worker (jamais leur valeur). À SUPPRIMER une fois le site en ordre.
import { NextResponse } from "next/server";
import { adminClient } from "@/lib/supabase";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const env = {
    NEXT_PUBLIC_SUPABASE_URL: Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL),
    NEXT_PUBLIC_SUPABASE_ANON_KEY: Boolean(process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY),
    SUPABASE_SERVICE_ROLE_KEY: Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY),
    STRIPE_SECRET_KEY: Boolean(process.env.STRIPE_SECRET_KEY),
    SMTP_PASS: Boolean(process.env.SMTP_PASS),
  };
  let supabase: string;
  try {
    const { error } = await adminClient().from("products").select("slug", { head: true, count: "exact" });
    supabase = error ? `erreur Supabase : ${error.message}` : "ok";
  } catch (e) {
    supabase = `exception : ${e instanceof Error ? e.message : String(e)}`;
  }
  return NextResponse.json({ env, supabase });
}

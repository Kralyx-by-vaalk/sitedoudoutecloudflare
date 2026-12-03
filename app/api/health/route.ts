// Diagnostic réservé à l'admin (connecté) : indique si les variables sont présentes sur le Worker (jamais leur valeur).
import { NextResponse } from "next/server";
import { isAdmin } from "@/lib/admin-auth";
import { adminClient } from "@/lib/supabase";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  if (!(await isAdmin())) return NextResponse.json({ error: "Non autorisé." }, { status: 401 }); // plus de diagnostic public
  const env = {
    NEXT_PUBLIC_SUPABASE_URL: Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL),
    NEXT_PUBLIC_SUPABASE_ANON_KEY: Boolean(process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY),
    SUPABASE_SERVICE_ROLE_KEY: Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY),
    STRIPE_SECRET_KEY: Boolean(process.env.STRIPE_SECRET_KEY),
    SMTP_PASS: Boolean(process.env.SMTP_PASS),
    TURNSTILE_SECRET_KEY: Boolean(process.env.TURNSTILE_SECRET_KEY),
    NEXT_PUBLIC_TURNSTILE_SITE_KEY: Boolean(process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY), // « false » ici = variable absente au BUILD
    ORDER_SIMULATION_ACTIVE: process.env.NEXT_PUBLIC_ORDER_SIMULATION !== "false", // doit être false en production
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

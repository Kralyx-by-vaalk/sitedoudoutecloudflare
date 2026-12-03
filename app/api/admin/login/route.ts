import { NextResponse } from "next/server";
import { authClient } from "@/lib/supabase-auth";
import { supabaseConfigured } from "@/lib/supabase";
import { TURNSTILE_ERROR, verifyTurnstile } from "@/lib/turnstile";

export const runtime = "nodejs";

export async function POST(req: Request) {
  if (!supabaseConfigured) return NextResponse.json({ error: "Supabase n'est pas configuré sur ce site." }, { status: 503 });
  let body: { email?: unknown; password?: unknown; turnstile?: unknown } = {};
  try {
    body = await req.json();
  } catch {}
  const email = typeof body.email === "string" ? body.email.trim() : "";
  const password = typeof body.password === "string" ? body.password : "";
  if (!email || !password) return NextResponse.json({ error: "E-mail et mot de passe requis." }, { status: 400 });

  if (!(await verifyTurnstile(body.turnstile, req))) return NextResponse.json({ error: TURNSTILE_ERROR }, { status: 403 });

  const sb = await authClient();
  const { error } = await sb.auth.signInWithPassword({ email, password });
  if (error) return NextResponse.json({ error: "E-mail ou mot de passe incorrect." }, { status: 401 });

  const { data: ok } = await sb.rpc("is_admin");
  if (ok !== true) {
    await sb.auth.signOut();
    return NextResponse.json({ error: "Ce compte n'a pas accès à l'administration." }, { status: 403 });
  }
  return NextResponse.json({ ok: true });
}

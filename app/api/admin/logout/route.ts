import { NextResponse } from "next/server";
import { supabaseConfigured } from "@/lib/supabase";
import { authClient } from "@/lib/supabase-auth";

export const runtime = "nodejs";

export async function POST() {
  if (supabaseConfigured) {
    try {
      await (await authClient()).auth.signOut();
    } catch {}
  }
  return NextResponse.json({ ok: true });
}

// Carnet d'adresses du client connecté (points relais). La session du client est utilisée : la RLS l'empêche de toucher aux autres comptes.
import { NextResponse } from "next/server";
import { listAddresses, MAX_ADDRESSES, promoteDefault, saveRelay } from "@/lib/addresses";
import { sanitizeRelay } from "@/lib/relay";
import { supabaseConfigured } from "@/lib/supabase";
import { authClient } from "@/lib/supabase-auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const fail = (error: string, status = 400) => NextResponse.json({ error }, { status });
const label = (v: unknown) => (typeof v === "string" ? v.trim().slice(0, 40) : "");

async function session() {
  if (!supabaseConfigured) return null;
  const sb = await authClient();
  const { data } = await sb.auth.getUser();
  return data.user ? { sb, userId: data.user.id } : null;
}

export async function GET() {
  const s = await session();
  if (!s) return NextResponse.json({ addresses: [] });
  try {
    return NextResponse.json({ addresses: await listAddresses(s.sb) });
  } catch (e) {
    console.error(e);
    return fail("Impossible de charger vos adresses.", 500);
  }
}

/** Ajoute un point relais ({ relay, label?, makeDefault? }). */
export async function POST(req: Request) {
  const s = await session();
  if (!s) return fail("Connectez-vous pour enregistrer une adresse.", 401);
  const b = (await req.json().catch(() => ({}))) as { relay?: unknown; label?: unknown; makeDefault?: unknown };
  const relay = sanitizeRelay(b.relay);
  if (!relay) return fail("Point relais invalide.");
  try {
    const before = await listAddresses(s.sb);
    if (before.length >= MAX_ADDRESSES && !before.some((a) => a.relay.zip === relay.zip && a.relay.name === relay.name)) return fail(`Vous pouvez enregistrer jusqu'à ${MAX_ADDRESSES} adresses. Supprimez-en une d'abord.`);
    const saved = await saveRelay(s.sb, s.userId, relay, { label: label(b.label) || undefined });
    if (b.makeDefault === true && !saved.isDefault) await s.sb.rpc("set_default_address", { p_id: saved.id });
    return NextResponse.json({ addresses: await listAddresses(s.sb) });
  } catch (e) {
    console.error(e);
    return fail("Enregistrement impossible. Réessayez dans un instant.", 500);
  }
}

/** Renomme ({ id, label }) ou définit par défaut ({ id, isDefault: true }). */
export async function PATCH(req: Request) {
  const s = await session();
  if (!s) return fail("Non connecté.", 401);
  const b = (await req.json().catch(() => ({}))) as { id?: unknown; label?: unknown; isDefault?: unknown };
  if (typeof b.id !== "string" || b.id.length > 64) return fail("Adresse inconnue.");
  try {
    if (b.label !== undefined) {
      const l = label(b.label);
      if (!l) return fail("Donnez un nom à cette adresse (ex. Maison).");
      const { error } = await s.sb.from("customer_addresses").update({ label: l }).eq("id", b.id);
      if (error) throw new Error(error.message);
    }
    if (b.isDefault === true) {
      const { error } = await s.sb.rpc("set_default_address", { p_id: b.id });
      if (error) throw new Error(error.message);
    }
    return NextResponse.json({ addresses: await listAddresses(s.sb) });
  } catch (e) {
    console.error(e);
    return fail("Modification impossible. Réessayez dans un instant.", 500);
  }
}

export async function DELETE(req: Request) {
  const s = await session();
  if (!s) return fail("Non connecté.", 401);
  const id = new URL(req.url).searchParams.get("id") ?? "";
  if (!id || id.length > 64) return fail("Adresse inconnue.");
  try {
    const { error } = await s.sb.from("customer_addresses").delete().eq("id", id);
    if (error) throw new Error(error.message);
    await promoteDefault(s.sb);
    return NextResponse.json({ addresses: await listAddresses(s.sb) });
  } catch (e) {
    console.error(e);
    return fail("Suppression impossible. Réessayez dans un instant.", 500);
  }
}

// Clients du panneau admin : comptes (Supabase Auth) + notes internes. Les achats viennent des commandes (déjà chargées côté panneau).
import { NextResponse } from "next/server";
import { isAdmin } from "@/lib/admin-auth";
import { adminClient } from "@/lib/supabase";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const deny = () => NextResponse.json({ error: "Non autorisé." }, { status: 401 });
const bad = (error: string, status = 400) => NextResponse.json({ error }, { status });
const normEmail = (v: unknown) => (typeof v === "string" && /^\S+@\S+\.\S+$/.test(v.trim()) && v.length <= 200 ? v.trim().toLowerCase() : null);
const str = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");

export async function GET() {
  if (!(await isAdmin())) return deny();
  try {
    const sb = adminClient();
    const accounts: { email: string; name: string; tel: string; createdAt: string }[] = [];
    for (let page = 1; page <= 5; page++) {
      const { data, error } = await sb.auth.admin.listUsers({ page, perPage: 1000 });
      if (error) throw error;
      for (const u of data.users) {
        const m = u.user_metadata ?? {};
        if (!u.email) continue;
        accounts.push({ email: u.email.toLowerCase(), name: `${str(m.prenom ?? m.given_name, 60)} ${str(m.nom ?? m.family_name, 60)}`.trim() || str(m.full_name ?? m.name, 120), tel: str(m.tel, 20), createdAt: u.created_at });
      }
      if (data.users.length < 1000) break;
    }
    const { data: notes, error } = await sb.from("customer_notes").select("email,note");
    if (error) throw error;
    return NextResponse.json({ accounts, notes: Object.fromEntries((notes ?? []).map((n) => [n.email as string, n.note as string])) });
  } catch (e) {
    console.error(e);
    return bad("Impossible de charger les clients.", 500);
  }
}

/** Enregistre la note interne d'un client : { email, note }. */
export async function PATCH(req: Request) {
  if (!(await isAdmin())) return deny();
  const b = (await req.json().catch(() => ({}))) as { email?: unknown; note?: unknown };
  const email = normEmail(b.email);
  if (!email) return bad("Client inconnu.");
  const note = str(b.note, 2000);
  const sb = adminClient();
  const { error } = note ? await sb.from("customer_notes").upsert({ email, note, updated_at: new Date().toISOString() }) : await sb.from("customer_notes").delete().eq("email", email);
  if (error) {
    console.error(error);
    return bad("Impossible d'enregistrer la note.", 500);
  }
  return NextResponse.json({ ok: true });
}

/**
 * Supprime les données personnelles d'un client (RGPD) : ses commandes restent pour la comptabilité mais deviennent anonymes,
 * son compte et son carnet d'adresses sont supprimés. Refusé tant qu'une commande est en cours.
 */
export async function DELETE(req: Request) {
  if (!(await isAdmin())) return deny();
  const email = normEmail(new URL(req.url).searchParams.get("email"));
  if (!email) return bad("Client inconnu.");
  const sb = adminClient();
  try {
    const like = email.replace(/[\\%_]/g, "\\$&");
    const { data: orders, error } = await sb.from("orders").select("id,status").ilike("customer_email", like);
    if (error) throw error;
    if ((orders ?? []).some((o) => ["paid", "preparing", "shipped"].includes(o.status as string))) return bad("Ce client a une commande en cours. Terminez-la (livrée ou annulée) avant de supprimer ses données.", 409);
    if (orders?.length) {
      const { error: e1 } = await sb.from("orders").update({ customer_name: "Client supprimé", customer_email: null, customer_phone: null, shipping_address: null, user_id: null, internal_note: null }).in("id", orders.map((o) => o.id as string));
      if (e1) throw e1;
    }
    for (let page = 1; page <= 5; page++) {
      const { data, error: e2 } = await sb.auth.admin.listUsers({ page, perPage: 1000 });
      if (e2) throw e2;
      const u = data.users.find((x) => x.email?.toLowerCase() === email);
      if (u) {
        const { error: e3 } = await sb.auth.admin.deleteUser(u.id);
        if (e3) throw e3;
        break;
      }
      if (data.users.length < 1000) break;
    }
    await sb.from("customer_notes").delete().eq("email", email);
    return NextResponse.json({ ok: true });
  } catch (e) {
    console.error(e);
    return bad("Suppression impossible pour le moment. Réessayez.", 500);
  }
}

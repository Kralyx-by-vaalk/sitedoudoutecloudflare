// Comptes clients (Supabase Auth). Session dans les cookies, posée côté serveur comme pour l'admin.
// GET = qui est connecté ; POST { action } = login | signup | logout | update | password | forgot.
import type { User } from "@supabase/supabase-js";
import { NextResponse } from "next/server";
import { authClient } from "@/lib/supabase-auth";
import { supabaseConfigured } from "@/lib/supabase";
import { TURNSTILE_ERROR, verifyTurnstile } from "@/lib/turnstile";

export const runtime = "nodejs";

export type AccountUser = { id: string; email: string; prenom: string; nom: string; tel: string };
const str = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");
// Compte Google : prénom/nom viennent de given_name / family_name (ou, à défaut, du nom complet).
const toUser = (u: User): AccountUser => {
  const m = u.user_metadata ?? {};
  const full = str(m.full_name ?? m.name, 120).split(" ");
  return {
    id: u.id,
    email: u.email ?? "",
    prenom: str(m.prenom ?? m.given_name ?? full[0], 60),
    nom: str(m.nom ?? m.family_name ?? full.slice(1).join(" "), 60),
    tel: str(m.tel, 20),
  };
};
const validTel = (t: string) => t === "" || (/^[+\d][\d\s.()-]{7,19}$/.test(t) && t.replace(/\D/g, "").length >= 9);
const fail = (error: string, status = 400) => NextResponse.json({ error }, { status });

export async function GET() {
  if (!supabaseConfigured) return NextResponse.json({ configured: false, user: null });
  const sb = await authClient();
  const { data } = await sb.auth.getUser();
  return NextResponse.json({ configured: true, user: data.user ? toUser(data.user) : null });
}

export async function POST(req: Request) {
  if (!supabaseConfigured) return fail("Les comptes ne sont pas disponibles pour le moment.", 503);
  let b: Record<string, unknown> = {};
  try {
    b = await req.json();
  } catch {}
  // Anti-robots sur les formulaires publics (connexion, création de compte, mot de passe oublié).
  if ((b.action === "login" || b.action === "signup" || b.action === "forgot") && !(await verifyTurnstile(b.turnstile, req))) return fail(TURNSTILE_ERROR, 403);
  const origin = req.headers.get("origin") ?? new URL(req.url).origin;
  const sb = await authClient();

  switch (b.action) {
    case "login": {
      const email = str(b.email, 120);
      const password = typeof b.password === "string" ? b.password : "";
      if (!email || !password) return fail("E-mail et mot de passe requis.");
      const { data, error } = await sb.auth.signInWithPassword({ email, password });
      if (error || !data.user) return fail(error?.message?.toLowerCase().includes("confirm") ? "Confirmez d'abord votre adresse e-mail (lien reçu par e-mail)." : "E-mail ou mot de passe incorrect.", 401);
      return NextResponse.json({ user: toUser(data.user) });
    }

    case "signup": {
      const email = str(b.email, 120);
      const password = typeof b.password === "string" ? b.password : "";
      const prenom = str(b.prenom, 60);
      const nom = str(b.nom, 60);
      const tel = str(b.tel, 20);
      if (!prenom || !nom) return fail("Prénom et nom obligatoires.");
      if (!/^\S+@\S+\.\S+$/.test(email)) return fail("E-mail invalide.");
      if (password.length < 8 || password.length > 72) return fail("Le mot de passe doit faire entre 8 et 72 caractères.");
      if (!validTel(tel)) return fail("Téléphone invalide.");
      const { data, error } = await sb.auth.signUp({ email, password, options: { data: { prenom, nom, tel }, emailRedirectTo: `${origin}/auth/callback?next=/compte` } });
      const exists = error?.message?.toLowerCase().includes("registered") || (data.user && (data.user.identities?.length ?? 1) === 0);
      if (exists) return fail("Un compte existe déjà avec cet e-mail : connectez-vous.", 409);
      if (error || !data.user) {
        console.error("Supabase signUp error", error?.status, error?.code, error?.message); // visible dans Vercel > Logs
        const code = error?.code ?? "";
        if (code === "weak_password") return fail("Mot de passe refusé (trop faible ou trop courant). Choisissez-en un plus long et moins prévisible.", 422);
        if (code === "over_email_send_rate_limit" || error?.status === 429) return fail("Trop d'e-mails envoyés pour le moment (limite de Supabase). Réessayez dans une heure, ou configurez un SMTP.", 429);
        if (code === "signup_disabled") return fail("Les inscriptions sont désactivées dans Supabase.", 403);
        if (code === "email_address_invalid") return fail("Cette adresse e-mail est refusée. Essayez-en une autre.", 422);
        return fail(`Création du compte impossible${code ? ` (${code})` : ""}. Réessayez dans un instant.`, 502);
      }
      // Avec la confirmation d'e-mail activée dans Supabase, il n'y a pas encore de session.
      return NextResponse.json(data.session ? { user: toUser(data.user), needsConfirm: false } : { needsConfirm: true });
    }

    case "google": {
      // Jeton Google (bouton intégré au site) échangé contre une session Supabase. Le nonce brut doit correspondre au haché envoyé à Google.
      const token = typeof b.credential === "string" ? b.credential.slice(0, 4000) : "";
      const nonce = typeof b.nonce === "string" ? b.nonce.slice(0, 200) : "";
      if (!token || !nonce) return fail("Connexion Google invalide.");
      const { data, error } = await sb.auth.signInWithIdToken({ provider: "google", token, nonce });
      if (error || !data.user) {
        console.error("Supabase signInWithIdToken error", error?.status, error?.code, error?.message);
        return fail("La connexion avec Google a échoué. Réessayez, ou utilisez votre e-mail.", 401);
      }
      return NextResponse.json({ user: toUser(data.user) });
    }

    case "logout": {
      await sb.auth.signOut();
      return NextResponse.json({ ok: true });
    }

    case "update": {
      const { data: cur } = await sb.auth.getUser();
      if (!cur.user) return fail("Non connecté.", 401);
      const prenom = str(b.prenom, 60);
      const nom = str(b.nom, 60);
      const tel = str(b.tel, 20);
      if (!prenom || !nom) return fail("Prénom et nom obligatoires.");
      if (!validTel(tel)) return fail("Téléphone invalide.");
      const { data, error } = await sb.auth.updateUser({ data: { prenom, nom, tel } });
      if (error || !data.user) return fail("Enregistrement impossible.", 502);
      return NextResponse.json({ user: toUser(data.user) });
    }

    case "password": {
      const { data: cur } = await sb.auth.getUser();
      if (!cur.user) return fail("Non connecté.", 401);
      const password = typeof b.password === "string" ? b.password : "";
      if (password.length < 8 || password.length > 72) return fail("Le mot de passe doit faire entre 8 et 72 caractères.");
      const { error } = await sb.auth.updateUser({ password });
      if (error) return fail("Changement impossible (choisissez un autre mot de passe).", 400);
      return NextResponse.json({ ok: true });
    }

    case "forgot": {
      const email = str(b.email, 120);
      if (/^\S+@\S+\.\S+$/.test(email)) await sb.auth.resetPasswordForEmail(email, { redirectTo: `${origin}/auth/callback?next=/compte` });
      return NextResponse.json({ ok: true }); // même réponse que l'adresse existe ou non
    }

    default:
      return fail("Action inconnue.");
  }
}

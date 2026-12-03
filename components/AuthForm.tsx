"use client";

import { useState } from "react";
import { accountApi, useAuth } from "./AuthProvider";
import GoogleButton from "./GoogleButton";
import Turnstile, { TURNSTILE_SITE_KEY } from "./Turnstile";
import type { AccountUser } from "@/app/api/account/route";

type Mode = "login" | "signup" | "forgot";

/** Connexion / création de compte / mot de passe oublié. onDone est appelé quand la personne est connectée. */
export default function AuthForm({ onDone, idPrefix = "au", next = "/compte" }: { onDone?: (kind: "login" | "signup") => void; idPrefix?: string; next?: string }) {
  const { setUser } = useAuth();
  const [mode, setMode] = useState<Mode>("login");
  const [f, setF] = useState({ prenom: "", nom: "", tel: "", email: "", password: "" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [token, setToken] = useState("");
  const [tsKey, setTsKey] = useState(0);
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => setF({ ...f, [k]: e.target.value });
  const id = (s: string) => `${idPrefix}-${s}`;

  const switchMode = (m: Mode) => { setMode(m); setError(""); setNotice(""); };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setError("");
    setNotice("");
    if (mode === "forgot") {
      const { ok, data } = await accountApi("forgot", { email: f.email, turnstile: token });
      if (ok) setNotice("Si un compte existe avec cet e-mail, un lien pour choisir un nouveau mot de passe vient d'être envoyé.");
      else setError(data.error ?? "Envoi impossible. Réessayez.");
    } else if (mode === "login") {
      const { ok, data } = await accountApi<{ user?: AccountUser }>("login", { email: f.email, password: f.password, turnstile: token });
      if (ok && data.user) { setUser(data.user); onDone?.("login"); } else setError(data.error ?? "Connexion impossible.");
    } else {
      const { ok, data } = await accountApi<{ user?: AccountUser; needsConfirm?: boolean }>("signup", { ...f, turnstile: token });
      if (ok && data.user) { setUser(data.user); onDone?.("signup"); }
      else if (ok && data.needsConfirm) setNotice("Compte créé ! Un e-mail de confirmation vient de vous être envoyé : cliquez sur le lien pour activer votre compte, puis connectez-vous.");
      else setError(data.error ?? "Création du compte impossible.");
    }
    setBusy(false);
    setTsKey((k) => k + 1); // le jeton Turnstile ne sert qu'une fois
  };

  return (
    <div>
      {mode !== "forgot" && (
        <div className="flex gap-2" role="tablist">
          {([["login", "Se connecter"], ["signup", "Créer un compte"]] as const).map(([k, label]) => (
            <button key={k} type="button" role="tab" aria-selected={mode === k} onClick={() => switchMode(k)} className={`min-h-[44px] flex-1 rounded-full border-2 border-ink px-3 font-bold ${mode === k ? "bg-lavender" : "bg-white"}`}>{label}</button>
          ))}
        </div>
      )}
      {mode !== "forgot" && (
        <>
          <div className="mt-5"><GoogleButton next={next} onDone={() => onDone?.("login")} /></div>
          <p className="mt-4 text-center text-sm text-ink-soft">ou avec votre e-mail</p>
        </>
      )}
      <form onSubmit={submit} className="mt-3 space-y-4">
        {mode === "forgot" && <p className="font-bold">Mot de passe oublié</p>}
        {mode === "signup" && (
          <div className="grid gap-4 sm:grid-cols-2">
            <div><label htmlFor={id("prenom")} className="mb-1 block font-bold">Prénom</label><input id={id("prenom")} required className="field" value={f.prenom} onChange={set("prenom")} autoComplete="given-name" /></div>
            <div><label htmlFor={id("nom")} className="mb-1 block font-bold">Nom</label><input id={id("nom")} required className="field" value={f.nom} onChange={set("nom")} autoComplete="family-name" /></div>
          </div>
        )}
        <div><label htmlFor={id("mail")} className="mb-1 block font-bold">E-mail</label><input id={id("mail")} type="email" inputMode="email" required className="field" value={f.email} onChange={set("email")} autoComplete="email" autoCapitalize="none" /></div>
        {mode === "signup" && <div><label htmlFor={id("tel")} className="mb-1 block font-bold">Téléphone (facultatif)</label><input id={id("tel")} type="tel" inputMode="tel" className="field" value={f.tel} onChange={set("tel")} autoComplete="tel" /></div>}
        {mode !== "forgot" && (
          <div>
            <label htmlFor={id("pwd")} className="mb-1 block font-bold">Mot de passe{mode === "signup" ? " (8 caractères minimum)" : ""}</label>
            <input id={id("pwd")} type="password" required minLength={mode === "signup" ? 8 : undefined} className="field" value={f.password} onChange={set("password")} autoComplete={mode === "login" ? "current-password" : "new-password"} />
          </div>
        )}
        <Turnstile onToken={setToken} resetKey={tsKey} />
        {error && <p role="alert" className="font-bold text-red-700">{error}</p>}
        {notice && <p role="status" className="rounded-2xl border-2 border-dashed border-ink/40 bg-white/70 px-4 py-2 text-sm">{notice}</p>}
        <button type="submit" disabled={busy || (Boolean(TURNSTILE_SITE_KEY) && !token)} className="btn w-full disabled:cursor-wait">
          {busy ? "Patientez…" : mode === "login" ? "Se connecter" : mode === "signup" ? "Créer mon compte" : "Envoyer le lien"}
        </button>
        {mode === "login" && <button type="button" onClick={() => switchMode("forgot")} className="min-h-[44px] text-sm underline underline-offset-2">Mot de passe oublié ?</button>}
        {mode === "forgot" && <button type="button" onClick={() => switchMode("login")} className="min-h-[44px] text-sm underline underline-offset-2">← Retour à la connexion</button>}
      </form>
    </div>
  );
}

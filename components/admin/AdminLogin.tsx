"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

export default function AdminLogin() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErr("");
    try {
      const r = await fetch("/api/admin/login", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email, password }) });
      if (!r.ok) setErr((await r.json().catch(() => null))?.error ?? "Connexion impossible.");
      else router.refresh();
    } catch {
      setErr("Connexion impossible.");
    }
    setBusy(false);
  };

  return (
    <div className="grid min-h-screen place-items-center px-5 py-10">
      <form onSubmit={submit} className="sticker blob-c w-full max-w-sm space-y-4 bg-white p-6">
        <h1 className="text-3xl font-bold">Administration</h1>
        <div>
          <label htmlFor="u" className="mb-1 block font-bold">E-mail</label>
          <input id="u" type="email" className="field" autoComplete="username" autoCapitalize="none" value={email} onChange={(e) => setEmail(e.target.value)} />
        </div>
        <div>
          <label htmlFor="p" className="mb-1 block font-bold">Mot de passe</label>
          <input id="p" type="password" className="field" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
        </div>
        {err && <p role="alert" className="font-semibold text-red-700">{err}</p>}
        <button type="submit" className="btn w-full" aria-busy={busy} disabled={busy}>{busy ? "Connexion…" : "Se connecter"}</button>
      </form>
    </div>
  );
}

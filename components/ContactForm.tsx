"use client";

import { useState } from "react";
import { SITE } from "@/lib/site";
import Turnstile, { TURNSTILE_SITE_KEY } from "./Turnstile";

export default function ContactForm({ initialMessage = "" }: { initialMessage?: string }) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState(initialMessage);
  const [website, setWebsite] = useState(""); // champ piège : invisible pour les humains
  const [state, setState] = useState<"idle" | "sending" | "sent">("idle");
  const [error, setError] = useState("");
  const [token, setToken] = useState("");
  const [tsKey, setTsKey] = useState(0);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (state === "sending") return;
    setState("sending");
    setError("");
    try {
      const res = await fetch("/api/contact", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name, email, message, website, turnstile: token }) });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) throw new Error(data.error || "Envoi impossible.");
      setState("sent");
    } catch (err) {
      setError(err instanceof Error && err.message ? err.message : "Envoi impossible. Réessayez dans un instant.");
      setState("idle");
    }
    setTsKey((k) => k + 1); // le jeton Turnstile ne sert qu'une fois
  };

  if (state === "sent")
    return (
      <div role="status" className="sticker blob-c bg-white p-6 text-center md:p-8">
        <p className="text-2xl font-bold">Message envoyé, merci {name.trim().split(" ")[0]} !</p>
        <p className="mt-2">On vous répond très vite à l&rsquo;adresse {email}.</p>
        <button type="button" className="btn btn-soft mt-5" onClick={() => { setMessage(""); setState("idle"); }}>Envoyer un autre message</button>
      </div>
    );

  return (
    <form onSubmit={submit} className="sticker blob-c space-y-4 bg-white p-6 md:p-8">
      <div>
        <label htmlFor="ct-name" className="mb-1 block font-semibold">Votre prénom</label>
        <input id="ct-name" className="field" required maxLength={120} value={name} onChange={(e) => setName(e.target.value)} autoComplete="given-name" />
      </div>
      <div>
        <label htmlFor="ct-mail" className="mb-1 block font-semibold">Votre e-mail</label>
        <input id="ct-mail" type="email" inputMode="email" className="field" required maxLength={200} value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" />
      </div>
      <div>
        <label htmlFor="ct-msg" className="mb-1 block font-semibold">Votre message</label>
        <textarea id="ct-msg" rows={6} className="field" required maxLength={5000} value={message} onChange={(e) => setMessage(e.target.value)} />
      </div>
      <div aria-hidden="true" className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
        <label>Ne pas remplir<input tabIndex={-1} autoComplete="off" value={website} onChange={(e) => setWebsite(e.target.value)} /></label>
      </div>
      <Turnstile onToken={setToken} resetKey={tsKey} />
      {error && (
        <p role="alert" className="rounded-2xl border-2 border-ink bg-butter px-4 py-2 font-bold">
          {error} <a className="underline underline-offset-4" href={`mailto:${SITE.email}`}>{SITE.email}</a>
        </p>
      )}
      <button type="submit" disabled={state === "sending" || (Boolean(TURNSTILE_SITE_KEY) && !token)} className="btn w-full sm:w-auto">{state === "sending" ? "Envoi…" : "Envoyer"}</button>
    </form>
  );
}

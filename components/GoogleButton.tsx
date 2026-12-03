"use client";

import { useEffect, useRef, useState } from "react";
import { accountApi, useAuth } from "./AuthProvider";
import type { AccountUser } from "@/app/api/account/route";

/* Bouton officiel « Sign in with Google » (Google Identity Services) : la fenêtre Google affiche le nom de CE site,
   pas le domaine supabase.co. Le jeton Google est ensuite échangé contre une session Supabase (signInWithIdToken).
   Sans NEXT_PUBLIC_GOOGLE_CLIENT_ID (ou si le script de Google est bloqué), on retombe sur la redirection classique. */
const CLIENT_ID = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID;

type GIS = {
  accounts: { id: { initialize: (o: Record<string, unknown>) => void; renderButton: (el: HTMLElement, o: Record<string, unknown>) => void } };
};

let gisPromise: Promise<void> | null = null;
const loadGis = () =>
  (gisPromise ??= new Promise<void>((ok, ko) => {
    const s = document.createElement("script");
    s.src = "https://accounts.google.com/gsi/client";
    s.async = true;
    s.onload = () => ok();
    s.onerror = () => { gisPromise = null; ko(new Error("gsi")); };
    document.head.appendChild(s);
  }));

// Nonce : la version hachée va à Google, la version brute à Supabase, qui vérifie que les deux correspondent.
async function makeNonce() {
  const raw = btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(32))));
  const hash = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(raw));
  const hashed = Array.from(new Uint8Array(hash)).map((b) => b.toString(16).padStart(2, "0")).join("");
  return { raw, hashed };
}

export default function GoogleButton({ next, onDone }: { next: string; onDone?: () => void }) {
  const { setUser } = useAuth();
  const box = useRef<HTMLDivElement>(null);
  const [fallback, setFallback] = useState(!CLIENT_ID);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!CLIENT_ID) return;
    let off = false;
    (async () => {
      try {
        await loadGis();
        const nonce = await makeNonce();
        if (off || !box.current) return;
        const g = (window as unknown as { google: GIS }).google;
        g.accounts.id.initialize({
          client_id: CLIENT_ID,
          nonce: nonce.hashed,
          use_fedcm_for_prompt: true,
          itp_support: true,
          callback: async (r: { credential?: string }) => {
            if (!r.credential) return;
            setError("");
            const { ok, data } = await accountApi<{ user?: AccountUser }>("google", { credential: r.credential, nonce: nonce.raw });
            if (ok && data.user) { setUser(data.user); onDone?.(); } else setError(data.error ?? "La connexion avec Google a échoué.");
          },
        });
        g.accounts.id.renderButton(box.current, { type: "standard", theme: "outline", size: "large", text: "continue_with", shape: "pill", logo_alignment: "left", locale: "fr", width: Math.min(400, Math.max(200, box.current.clientWidth)) });
      } catch {
        if (!off) setFallback(true);
      }
    })();
    return () => {
      off = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (fallback)
    return (
      <a href={`/auth/google?next=${encodeURIComponent(next)}`} className="btn btn-soft w-full">
        <svg viewBox="0 0 48 48" className="h-5 w-5" aria-hidden="true">
          <path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.5 5.4 2.6 13.2l7.9 6.1C12.4 13.6 17.7 9.5 24 9.5z" />
          <path fill="#4285F4" d="M46.5 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.7c-.6 3-2.3 5.5-4.8 7.2l7.5 5.8c4.4-4.1 7.1-10.1 7.1-17.5z" />
          <path fill="#FBBC05" d="M10.5 28.7c-.5-1.5-.8-3.1-.8-4.7s.3-3.2.8-4.7l-7.9-6.1C.9 16.4 0 20.1 0 24s.9 7.6 2.6 10.8l7.9-6.1z" />
          <path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.5-5.8c-2.1 1.4-4.8 2.3-8.4 2.3-6.3 0-11.6-4.1-13.5-9.8l-7.9 6.1C6.5 42.6 14.6 48 24 48z" />
        </svg>
        Continuer avec Google
      </a>
    );

  return (
    <div>
      <div ref={box} className="flex min-h-[44px] w-full justify-center" />
      {error && <p role="alert" className="mt-2 text-center font-bold text-red-700">{error}</p>}
    </div>
  );
}

"use client";

import { useEffect, useRef } from "react";

// ⚠️ NEXT_PUBLIC_* est lue au BUILD : à définir dans Cloudflare > Workers > Settings > Build > Variables (pas seulement en « Runtime »).
export const TURNSTILE_SITE_KEY = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY ?? "";

type TurnstileApi = {
  render: (el: HTMLElement, opts: Record<string, unknown>) => string;
  reset: (id?: string) => void;
  remove: (id?: string) => void;
};
declare global {
  interface Window {
    turnstile?: TurnstileApi;
  }
}

let loader: Promise<void> | undefined;
function loadTurnstile() {
  if (typeof window === "undefined") return Promise.reject(new Error("no window"));
  if (window.turnstile) return Promise.resolve();
  loader ??= new Promise<void>((ok, ko) => {
    const s = document.createElement("script");
    s.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
    s.async = true;
    s.onload = () => ok();
    s.onerror = () => { loader = undefined; ko(new Error("turnstile")); };
    document.head.appendChild(s);
  });
  return loader;
}

/**
 * Case « je ne suis pas un robot » de Cloudflare. Appelle onToken(jeton) quand elle est validée, onToken("") quand elle expire.
 * Changer resetKey relance la vérification (un jeton ne sert qu'une fois : à faire après chaque envoi).
 * Sans NEXT_PUBLIC_TURNSTILE_SITE_KEY, n'affiche rien (le serveur ne l'exige alors pas non plus tant que TURNSTILE_SECRET_KEY est absente).
 */
export default function Turnstile({ onToken, resetKey = 0, className }: { onToken: (token: string) => void; resetKey?: number; className?: string }) {
  const box = useRef<HTMLDivElement>(null);
  const widget = useRef<string | undefined>(undefined);
  const cb = useRef(onToken);
  cb.current = onToken;

  useEffect(() => {
    if (!TURNSTILE_SITE_KEY) return;
    let dead = false;
    loadTurnstile()
      .then(() => {
        if (dead || !box.current || !window.turnstile) return;
        widget.current = window.turnstile.render(box.current, {
          sitekey: TURNSTILE_SITE_KEY,
          language: "fr",
          callback: (t: string) => cb.current(t),
          "expired-callback": () => cb.current(""),
          "error-callback": () => cb.current(""),
        });
      })
      .catch(() => cb.current(""));
    return () => {
      dead = true;
      if (widget.current) window.turnstile?.remove(widget.current);
      widget.current = undefined;
    };
  }, []);

  useEffect(() => {
    if (resetKey > 0 && widget.current) {
      cb.current("");
      window.turnstile?.reset(widget.current);
    }
  }, [resetKey]);

  if (!TURNSTILE_SITE_KEY) return null;
  return <div ref={box} className={className} />;
}

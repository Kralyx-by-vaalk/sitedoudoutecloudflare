// Vérification Cloudflare Turnstile (anti-robots) côté serveur. ⚠️ Serveur uniquement.
// Variable runtime : TURNSTILE_SECRET_KEY (secret du Worker). Sans elle, la vérification est désactivée (le site continue de marcher).
// Côté navigateur : NEXT_PUBLIC_TURNSTILE_SITE_KEY (variable de BUILD, voir components/Turnstile.tsx).

export const turnstileEnforced = () => Boolean(process.env.TURNSTILE_SECRET_KEY);

/** Vrai si le jeton envoyé par le navigateur est valide (ou si Turnstile n'est pas configuré). Un jeton ne sert qu'une fois. */
export async function verifyTurnstile(token: unknown, req: Request): Promise<boolean> {
  const secret = process.env.TURNSTILE_SECRET_KEY;
  if (!secret) return true;
  if (typeof token !== "string" || token.length === 0 || token.length > 2048) return false;

  const body = new URLSearchParams({ secret, response: token });
  const ip = req.headers.get("cf-connecting-ip");
  if (ip) body.set("remoteip", ip);

  try {
    const r = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
      method: "POST",
      body,
      signal: AbortSignal.timeout(5000),
    });
    const d = (await r.json()) as { success?: boolean };
    return d.success === true;
  } catch (e) {
    console.error("Turnstile siteverify :", e); // en cas de doute on refuse : mieux vaut un message d'erreur qu'une porte ouverte
    return false;
  }
}

export const TURNSTILE_ERROR = "Vérification anti-robot non validée. Rechargez la page et réessayez.";

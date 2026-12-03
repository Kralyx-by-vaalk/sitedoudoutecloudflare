"use client";

import AuthForm from "../AuthForm";
import { useAuth } from "../AuthProvider";

/** Identification : se connecter / créer un compte (Supabase Auth) ou continuer en invité. */
export default function Identification({ onPass }: { onPass: (a: "guest" | "account") => void }) {
  const { user, ready, configured } = useAuth();

  if (user)
    return (
      <div className="sticker blob-c mx-auto max-w-lg bg-white p-6 text-center">
        <h2 className="text-2xl font-bold">Bonjour {user.prenom || user.email} !</h2>
        <p className="mt-2 text-ink-soft">Vous êtes connecté·e. Vos coordonnées et votre point relais habituel seront préremplis à l&rsquo;étape suivante.</p>
        <button type="button" onClick={() => onPass("account")} className="btn mt-5 w-full">Continuer</button>
      </div>
    );

  return (
    <div className="grid gap-6 md:grid-cols-2">
      <section className="sticker blob-c bg-white p-6" aria-label="Compte client">
        {!ready ? <p className="text-ink-soft" role="status">Chargement…</p> : configured ? <AuthForm idPrefix="co" next="/commande" onDone={() => onPass("account")} /> : <p className="text-ink-soft">Les comptes ne sont pas disponibles pour le moment : continuez en invité.</p>}
      </section>

      <section className="sticker blob-c flex flex-col bg-butter p-6" aria-label="Commander sans compte">
        <h2 className="text-2xl font-bold">Continuer en invité</h2>
        <p className="mt-2 flex-1 text-ink-soft">Pas besoin de compte : il vous suffit de votre e-mail et d&rsquo;un téléphone pour suivre la livraison.</p>
        <button type="button" onClick={() => onPass("guest")} className="btn btn-mint mt-5 w-full">Continuer en invité</button>
      </section>
    </div>
  );
}

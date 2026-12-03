"use client";

import { useState } from "react";
import RelayPicker from "./RelayPicker";
import { validPhone, type Customer } from "./types";
import { sameRelay, type RelayPoint, type SavedAddress } from "@/lib/relay";

/** Étape 2 : coordonnées + choix du point relais Mondial Relay. Les frais de port s'affichent dans le récapitulatif une fois le point choisi. */
export default function Delivery({ customer, setCustomer, relay, setRelay, saved, loggedIn, canShip, shippingError, onBack, onNext }: {
  customer: Customer;
  setCustomer: (c: Customer) => void;
  relay: RelayPoint | null;
  setRelay: (r: RelayPoint | null) => void;
  saved: SavedAddress[]; // points relais du carnet d'adresses (client connecté), « par défaut » en premier
  loggedIn: boolean;
  canShip: boolean; // un tarif de livraison est disponible pour ce panier
  shippingError: string;
  onBack: () => void;
  onNext: () => void;
}) {
  const [error, setError] = useState("");
  const inBook = !!relay && saved.some((a) => sameRelay(a.relay, relay));
  const set = (k: keyof Customer) => (e: React.ChangeEvent<HTMLInputElement>) => setCustomer({ ...customer, [k]: e.target.value });

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!validPhone(customer.tel)) return setError("Numéro de téléphone invalide.");
    if (!relay) return setError("Choisissez votre point relais sur la carte.");
    if (!canShip) return setError(shippingError || "Livraison indisponible pour ce panier.");
    setError("");
    onNext();
  };

  return (
    <form onSubmit={submit} className="space-y-5">
      <h2 className="text-2xl font-bold">Vos coordonnées</h2>
      <div className="grid gap-4 sm:grid-cols-2">
        <div><label htmlFor="prenom" className="mb-1 block font-bold">Prénom</label><input id="prenom" required className="field" value={customer.prenom} onChange={set("prenom")} autoComplete="given-name" /></div>
        <div><label htmlFor="nom" className="mb-1 block font-bold">Nom</label><input id="nom" required className="field" value={customer.nom} onChange={set("nom")} autoComplete="family-name" /></div>
        <div><label htmlFor="mail" className="mb-1 block font-bold">E-mail</label><input id="mail" type="email" inputMode="email" required className="field" value={customer.email} onChange={set("email")} autoComplete="email" /></div>
        <div><label htmlFor="tel" className="mb-1 block font-bold">Téléphone</label><input id="tel" type="tel" inputMode="tel" required className="field" value={customer.tel} onChange={set("tel")} autoComplete="tel" /></div>
      </div>

      <h2 className="pt-2 text-2xl font-bold">Votre point relais Mondial Relay</h2>

      {saved.length > 0 && (
        <fieldset className="space-y-2">
          <legend className="mb-1 font-bold">Mes adresses enregistrées</legend>
          {saved.map((a) => {
            const on = !!relay && sameRelay(a.relay, relay);
            return (
              <label key={a.id} className={`flex cursor-pointer items-start gap-3 rounded-2xl border-[2.5px] border-ink p-3 ${on ? "bg-lavender" : "bg-white"}`}>
                <input type="radio" name="saved-relay" className="mt-1.5 h-5 w-5 shrink-0 accent-[#3E3560]" checked={on} onChange={() => setRelay(a.relay)} />
                <span className="min-w-0">
                  <span className="flex flex-wrap items-center gap-2 font-bold">{a.label}{a.isDefault && <span className="rounded-full border-2 border-ink bg-white px-2 text-xs">Par défaut</span>}</span>
                  <span className="block text-sm">{a.relay.name} · {a.relay.address} · {a.relay.zip} {a.relay.city}</span>
                </span>
              </label>
            );
          })}
          {inBook ? (
            <button type="button" onClick={() => setRelay(null)} className="min-h-[44px] underline underline-offset-2">Choisir un autre point relais</button>
          ) : (
            !relay && <p className="pt-1 text-sm font-bold text-ink-soft">Ou choisissez un autre point relais :</p>
          )}
        </fieldset>
      )}

      {!inBook && <RelayPicker value={relay} onChange={setRelay} />}
      {loggedIn && relay && !inBook && <p className="text-sm text-ink-soft">💾 Ce point relais sera enregistré dans votre compte après votre commande.</p>}
      {!loggedIn && <p className="text-sm text-ink-soft">Astuce : avec un compte, vos points relais sont mémorisés pour la prochaine commande.</p>}

      {error && <p role="alert" className="font-bold text-red-700">{error}</p>}
      <div className="flex flex-wrap gap-3">
        <button type="button" onClick={onBack} className="btn btn-soft">Retour</button>
        <button type="submit" className="btn flex-1 sm:flex-none">Continuer vers le récapitulatif</button>
      </div>
    </form>
  );
}

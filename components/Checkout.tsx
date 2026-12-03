"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { useAuth } from "./AuthProvider";
import { useAddresses } from "./useAddresses";
import { useCart } from "./CartProvider";
import CheckoutSteps from "./CheckoutSteps";
import Delivery from "./checkout/Delivery";
import Identification from "./checkout/Identification";
import Recap from "./checkout/Recap";
import { EMPTY_CUSTOMER, type Account, type Customer } from "./checkout/types";
import { useQuote } from "./useQuote";
import { euro } from "@/lib/catalog";
import { newOrderNumber, saveOrder } from "@/lib/order";
import { relayText, type RelayPoint } from "@/lib/relay";
import { SITE } from "@/lib/site";

type Step = "identification" | "livraison" | "recap";
const INDEX: Record<Step, number> = { identification: 1, livraison: 2, recap: 3 }; // 0 = panier, 4 = paiement (Stripe)
const STORE = "commande-v1";

export default function Checkout() {
  const { clear } = useCart();
  const { user } = useAuth();
  const router = useRouter();
  const { lines, subtotal, opts, err: quoteErr } = useQuote();
  const stripeMode = !SITE.orderSimulation;

  const [step, setStep] = useState<Step>("identification");
  const [account, setAccount] = useState<Account>(null);
  const [customer, setCustomer] = useState<Customer>(EMPTY_CUSTOMER);
  const [relay, setRelay] = useState<RelayPoint | null>(null);
  const [cgv, setCgv] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [ready, setReady] = useState(false);
  const top = useRef<HTMLDivElement>(null);
  const addr = useAddresses();
  const prefilled = useRef(false);

  // Client connecté : son point relais par défaut (ou le dernier utilisé) est choisi d'office, sauf s'il a déjà choisi autre chose.
  useEffect(() => {
    if (!ready || prefilled.current || !addr.list) return;
    prefilled.current = true;
    if (!relay && addr.list[0]) setRelay(addr.list[0].relay);
  }, [ready, addr.list, relay]);
  const pickRelay = useCallback((r: RelayPoint | null) => {
    prefilled.current = true; // un choix manuel ne doit jamais être écrasé par le préremplissage
    setRelay(r);
  }, []);

  // Reprise après rechargement : on garde l'étape, les coordonnées et le point relais (jamais la case CGV : elle se recoche à chaque fois).
  useEffect(() => {
    try {
      const s = JSON.parse(sessionStorage.getItem(STORE) ?? "null") as { step?: Step; account?: Account; customer?: Customer; relay?: RelayPoint | null } | null;
      if (s) {
        if (s.customer) setCustomer({ ...EMPTY_CUSTOMER, ...s.customer });
        if (s.relay) setRelay(s.relay);
        if (s.account) setAccount(s.account);
        if (s.step && s.step in INDEX) setStep(s.step === "recap" && !(s.relay && s.customer) ? "livraison" : s.step);
      }
    } catch {}
    setReady(true);
  }, []);
  useEffect(() => {
    if (!ready) return;
    try {
      sessionStorage.setItem(STORE, JSON.stringify({ step, account, customer, relay }));
    } catch {}
  }, [ready, step, account, customer, relay]);

  // Compte connecté : on préremplit les coordonnées (sans écraser ce qui a déjà été saisi).
  useEffect(() => {
    if (!ready || !user) return;
    setCustomer((c) => ({ prenom: c.prenom || user.prenom, nom: c.nom || user.nom, email: c.email || user.email, tel: c.tel || user.tel }));
  }, [ready, user]);

  // Le bouton « retour » du navigateur ramène à l'étape précédente.
  useEffect(() => {
    if (!ready) return;
    window.history.replaceState({ step }, "");
    const pop = (e: PopStateEvent) => {
      const s = (e.state as { step?: Step } | null)?.step;
      if (s && s in INDEX) setStep(s);
    };
    window.addEventListener("popstate", pop);
    return () => window.removeEventListener("popstate", pop);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready]);

  const go = useCallback((s: Step) => {
    window.history.pushState({ step: s }, "");
    setStep(s);
    setError("");
    top.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, []);

  // Livraison : Mondial Relay (ou, à défaut, le premier tarif disponible). Le prix vient du serveur.
  const selected = opts?.find((o) => o.id === "mondial-relay" || /mondial/i.test(o.name)) ?? opts?.[0];
  const shipping = relay && selected ? selected.price : 0;
  const total = subtotal + shipping;

  if (lines.length === 0 && !pending)
    return (
      <div className="text-center">
        <p className="text-lg">Votre panier est vide.</p>
        <Link href="/collections/tout" className="btn mt-4">Voir la boutique</Link>
      </div>
    );
  if (!ready) return null;

  const pay = async () => {
    if (pending || !selected || !relay || !cgv) return;
    setError("");
    setPending(true);

    if (stripeMode) {
      // 2e clic : le serveur recalcule tout et renvoie l'adresse de la page Stripe (montant verrouillé).
      try {
        const res = await fetch("/api/checkout", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ lines: lines.map((l) => ({ slug: l.slug, qty: l.qty, details: l.details })), customer, relay, carrierId: selected.id, cgv: true }),
        });
        const data = (await res.json()) as { url?: string; error?: string };
        if (!res.ok || !data.url) throw new Error(data.error ?? "Erreur");
        window.location.href = data.url;
      } catch (e) {
        setError(e instanceof Error && e.message ? e.message : "Impossible de lancer le paiement.");
        setPending(false);
      }
      return;
    }

    // Commande simulée : le serveur l'enregistre (visible dans /admin > Commandes), puis on affiche la confirmation.
    setTimeout(async () => {
      let number = newOrderNumber();
      try {
        const res = await fetch("/api/order-simulation", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ lines: lines.map((l) => ({ slug: l.slug, qty: l.qty, details: l.details })), customer, relay, carrierId: selected.id }),
        });
        const data = (await res.json().catch(() => ({}))) as { number?: string };
        if (res.ok && data.number) number = data.number;
      } catch {}
      saveOrder({ number, date: new Date().toISOString(), lines, subtotal, shipping, carrier: selected.name, total, customer: { nom: `${customer.prenom} ${customer.nom}`.trim(), email: customer.email, adresse: relayText(relay), note: "" } });
      try {
        sessionStorage.removeItem(STORE);
      } catch {}
      router.push("/commande/merci");
      setTimeout(clear, 500);
    }, 1400);
  };

  const summary = (
    <aside className="sticker blob-c h-fit bg-white p-6 md:sticky md:top-24" aria-label="Récapitulatif">
      <h2 className="text-2xl font-bold">Votre panier</h2>
      <ul className="mt-4 space-y-3">
        {lines.map((l) => (
          <li key={l.id} className="flex justify-between gap-3">
            <span>{l.qty} × {l.name}{l.details.map((d) => <span key={d} className="block text-sm text-ink-soft">{d}</span>)}</span>
            <span className="font-bold">{euro(l.price * l.qty)}</span>
          </li>
        ))}
      </ul>
      <dl className="mt-5 space-y-1 border-t-2 border-ink pt-4">
        <div className="flex justify-between"><dt>Sous-total</dt><dd>{euro(subtotal)}</dd></div>
        <div className="flex justify-between"><dt>Livraison{relay && selected ? ` · ${selected.name}` : ""}</dt><dd>{!relay || !selected ? <span className="text-ink-soft">à choisir</span> : shipping === 0 ? "Offerte" : euro(shipping)}</dd></div>
        <div className="flex justify-between pt-2 font-display text-xl font-bold"><dt>Total TTC</dt><dd>{euro(total)}</dd></div>
      </dl>
    </aside>
  );

  return (
    <div ref={top} className="scroll-mt-24">
      <CheckoutSteps current={INDEX[step]} onGo={(i) => (i === 0 ? router.push("/panier") : go(i === 1 ? "identification" : "livraison"))} />

      {step === "identification" && (
        <Identification onPass={(a) => { setAccount(a); go("livraison"); }} />
      )}

      {step === "livraison" && (
        <div className="grid gap-10 md:grid-cols-[1fr_380px]">
          <Delivery
            customer={customer}
            setCustomer={setCustomer}
            relay={relay}
            setRelay={pickRelay}
            saved={addr.list ?? []}
            loggedIn={!!user}
            canShip={!!selected}
            shippingError={opts === null ? "Calcul des tarifs en cours, réessayez dans un instant." : quoteErr || "Aucun transporteur ne peut livrer ce colis (trop lourd). Contactez-nous pour une livraison sur mesure."}
            onBack={() => go("identification")}
            onNext={() => go("recap")}
          />
          {summary}
        </div>
      )}

      {step === "recap" && relay && selected && (
        <Recap
          lines={lines}
          subtotal={subtotal}
          shipping={shipping}
          carrierName={selected.name}
          total={total}
          customer={customer}
          relay={relay}
          cgv={cgv}
          setCgv={setCgv}
          pending={pending}
          error={error}
          stripeMode={stripeMode}
          onEditContact={() => go("livraison")}
          onEditRelay={() => { pickRelay(null); go("livraison"); }}
          onBack={() => go("livraison")}
          onSubmit={pay}
        />
      )}
      {step === "recap" && (!relay || !selected) && (
        <div className="text-center">
          <p className="text-lg">{opts === null ? "Calcul des tarifs…" : "Il manque votre point relais ou un tarif de livraison."}</p>
          <button type="button" onClick={() => go("livraison")} className="btn mt-4">Retour à la livraison</button>
        </div>
      )}

      {SITE.stripeTestBanner && stripeMode && step === "recap" && <p className="mx-auto mt-6 max-w-3xl rounded-2xl border-2 border-dashed border-ink/40 bg-white/70 px-4 py-2 text-sm">Mode test : aucun vrai paiement. Sur la page Stripe, utilisez la carte 4242 4242 4242 4242, une date future et 3 chiffres au choix.</p>}
    </div>
  );
}

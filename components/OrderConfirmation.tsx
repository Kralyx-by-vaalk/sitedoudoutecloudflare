"use client";

import { motion } from "motion/react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useCart } from "./CartProvider";
import Confetti from "./Confetti";
import Mascot from "./Mascot";
import { euro } from "@/lib/catalog";
import { loadOrder, type Order } from "@/lib/order";
import { MASCOT, SITE } from "@/lib/site";

const STEPS = [
  { t: "On prépare", d: "Chaque livret est préparé et plastifié à la main." },
  { t: "On expédie", d: "Vous recevez un message avec le suivi du colis." },
  { t: "Il arrive", d: "À ouvrir en famille, et à feuilleter sans attendre." },
];

export default function OrderConfirmation() {
  const [order, setOrder] = useState<Order | null>(null);
  const [ready, setReady] = useState(false);
  const { clear } = useCart();
  useEffect(() => {
    const id = new URLSearchParams(window.location.search).get("session_id");
    if (!id) {
      setOrder(loadOrder());
      setReady(true);
      return;
    }
    // Retour de la page de paiement Stripe : on relit la commande payée.
    fetch(`/api/checkout-session?id=${encodeURIComponent(id)}`)
      .then((r) => (r.ok ? (r.json() as Promise<Order>) : null))
      .then((o) => {
        if (o) {
          setOrder(o);
          clear();
        }
      })
      .catch(() => {})
      .finally(() => setReady(true));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const first = order?.customer.nom.trim().split(" ")[0]; // le nom enregistré commence par le prénom

  return (
    <div className="mx-auto max-w-3xl">
      {order && <Confetti />}
      <div className="text-center">
        <Mascot mood="party" className="mx-auto w-56 md:w-64" />
        <h1 className="mt-6 text-4xl font-bold md:text-6xl">{first ? `Merci ${first} !` : "Merci !"}</h1>
        <p className="mt-4 text-lg">
          {order ? <>Votre commande <strong>{order.number}</strong> est bien enregistrée. {MASCOT.name} et toute l&rsquo;équipe s&rsquo;y mettent tout de suite.</> : "Votre commande est enregistrée."}
        </p>
        {SITE.orderSimulation && <p className="mx-auto mt-3 max-w-md rounded-2xl border-2 border-dashed border-ink/40 bg-white/70 px-4 py-2 text-sm">Mode démonstration : aucun paiement n&rsquo;a été pris et aucun e-mail n&rsquo;a été envoyé.</p>}
      </div>

      <ol className="mt-10 grid gap-4 md:grid-cols-3">
        {STEPS.map((s, i) => (
          <motion.li key={s.t} initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ type: "spring", stiffness: 140, damping: 16, delay: 0.5 + i * 0.12 }} className="sticker rounded-3xl bg-white p-5">
            <p className="font-display text-xl font-bold">{s.t}</p>
            <p className="mt-1 text-ink-soft">{s.d}</p>
          </motion.li>
        ))}
      </ol>

      {ready && order && (
        <motion.section initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.9, type: "spring", stiffness: 120, damping: 16 }} className="sticker blob-c mt-8 bg-white p-6 md:p-8" aria-label="Récapitulatif de la commande">
          <h2 className="text-2xl font-bold">Votre commande</h2>
          <ul className="mt-4 space-y-3">
            {order.lines.map((l) => (
              <li key={l.id} className="flex justify-between gap-3">
                <span>{l.qty} × {l.name}{l.details.map((d) => <span key={d} className="block text-sm text-ink-soft">{d}</span>)}</span>
                <span className="font-bold">{euro(l.price * l.qty)}</span>
              </li>
            ))}
          </ul>
          <dl className="mt-5 space-y-1 border-t-2 border-ink pt-4">
            <div className="flex justify-between"><dt>Sous-total</dt><dd>{euro(order.subtotal)}</dd></div>
            <div className="flex justify-between"><dt>Livraison{order.carrier ? ` · ${order.carrier}` : ""}</dt><dd>{order.shipping === 0 ? "Offerte" : euro(order.shipping)}</dd></div>
            <div className="flex justify-between pt-2 font-display text-xl font-bold"><dt>Total</dt><dd>{euro(order.total)}</dd></div>
          </dl>
          <p className="mt-5 text-sm text-ink-soft">Livraison en point relais :<br /><span className="whitespace-pre-line">{order.customer.adresse}</span></p>
        </motion.section>
      )}

      <div className="mt-10 flex flex-wrap justify-center gap-3">
        <Link href="/collections/tout" className="btn">Continuer mes achats</Link>
        <Link href="/" className="btn btn-soft">Retour à l&rsquo;accueil</Link>
      </div>
    </div>
  );
}

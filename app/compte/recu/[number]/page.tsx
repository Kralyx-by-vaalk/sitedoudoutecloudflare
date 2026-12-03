import type { Metadata } from "next";
import Link from "next/link";
import PrintButton from "@/components/account/PrintButton";
import { euro } from "@/lib/catalog";
import { customerOrderByNumber } from "@/lib/customer-orders";
import { customerSession } from "@/lib/customer-session";
import { SITE } from "@/lib/site";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Reçu de commande", robots: { index: false, follow: false } };

const d = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" }) : "");

/** Reçu imprimable (récapitulatif de commande). Visible seulement par le propriétaire de la commande. */
export default async function Page({ params }: { params: Promise<{ number: string }> }) {
  const { number } = await params;
  const s = await customerSession();
  const o = s && /^[\w-]{3,40}$/.test(number) ? await customerOrderByNumber(s, number) : null;

  if (!o)
    return (
      <div className="mx-auto max-w-xl px-5 py-16 text-center">
        <p className="text-xl font-bold">{s ? "Commande introuvable." : "Connectez-vous pour voir ce reçu."}</p>
        <Link href="/compte" className="btn mt-5">Mon compte</Link>
      </div>
    );

  return (
    <div className="mx-auto max-w-2xl px-5 py-10">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3 no-print">
        <Link href="/compte" className="font-bold underline underline-offset-4">← Mon compte</Link>
        <PrintButton />
      </div>
      <article className="rounded-2xl border-2 border-ink bg-white p-6 md:p-8">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b-2 border-ink/15 pb-5">
          <div>
            <p className="font-display text-2xl font-bold">{SITE.name}</p>
            <p className="text-ink-soft">{SITE.url.replace(/^https?:\/\//, "")} · {SITE.email}</p>
          </div>
          <div className="text-right">
            <p className="text-xl font-bold">Reçu de commande</p>
            <p>N° {o.number}</p>
            <p className="text-ink-soft">Passée le {d(o.paidAt ?? o.createdAt)}</p>
          </div>
        </div>

        <section className="grid gap-4 py-5 sm:grid-cols-2">
          <div><h2 className="font-bold">Client</h2><p className="text-ink-soft">{s!.name}<br />{s!.email}</p></div>
          {o.relay && <div><h2 className="font-bold">Livraison en point relais</h2><p className="text-ink-soft">{o.relay.name}<br />{o.relay.address}<br />{o.relay.zip} {o.relay.city}</p></div>}
        </section>

        <table className="w-full text-left">
          <thead><tr className="border-b-2 border-ink/15 text-sm text-ink-soft"><th className="py-2 font-bold">Article</th><th className="py-2 text-right font-bold">Qté</th><th className="py-2 text-right font-bold">Prix unitaire</th><th className="py-2 text-right font-bold">Total</th></tr></thead>
          <tbody>
            {o.items.map((i, n) => (
              <tr key={n} className="border-b border-ink/10 align-top">
                <td className="py-2 pr-2"><span className="font-bold">{i.name}</span>{i.details.filter((x) => !x.startsWith("Pages (")).map((x) => <span key={x} className="block text-sm text-ink-soft">{x}</span>)}</td>
                <td className="py-2 text-right">{i.qty}</td>
                <td className="py-2 text-right">{euro(i.unit)}</td>
                <td className="py-2 text-right font-bold">{euro(i.unit * i.qty)}</td>
              </tr>
            ))}
          </tbody>
        </table>

        <dl className="ml-auto mt-4 max-w-xs space-y-1">
          <div className="flex justify-between"><dt>Sous-total</dt><dd>{euro(o.subtotal)}</dd></div>
          <div className="flex justify-between"><dt>Livraison{o.carrier ? ` (${o.carrier})` : ""}</dt><dd>{o.shipping > 0 ? euro(o.shipping) : "Offerte"}</dd></div>
          <div className="flex justify-between border-t-2 border-ink/15 pt-1 text-lg font-bold"><dt>Total payé</dt><dd>{euro(o.total)}</dd></div>
          {o.refunds.map((f, n) => <div key={n} className="flex justify-between"><dt>Remboursé le {d(f.at)}</dt><dd>− {euro(f.amount)}</dd></div>)}
        </dl>
        <p className="mt-6 text-sm text-ink-soft">Paiement par carte bancaire, sécurisé par Stripe. Ce document récapitule votre commande ; il ne remplace pas une facture.</p>
      </article>
    </div>
  );
}

// Cartes enregistrées (Stripe). GET = liste ; POST = page Stripe pour ajouter une carte ; DELETE ?id= = retirer une carte.
// Aucun numéro de carte ne transite ni n'est conservé ici : tout est saisi et gardé chez Stripe.
import { NextResponse } from "next/server";
import { customerSession } from "@/lib/customer-session";
import { addCardSession, CardError, listCards, removeCard, stripeClient, stripeCustomerFor } from "@/lib/stripe-customer";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const fail = (error: string, status = 400) => NextResponse.json({ error }, { status });

async function ctx() {
  const s = await customerSession();
  if (!s) throw new CardError("Connectez-vous pour gérer vos cartes.", 401);
  if (!s.verified) throw new CardError("Confirmez d'abord votre adresse e-mail (lien reçu par e-mail).", 403);
  const stripe = stripeClient();
  return { stripe, customerId: await stripeCustomerFor(stripe, s) };
}
const handle = (e: unknown) => {
  if (e instanceof CardError) return fail(e.message, e.status);
  console.error("Cartes Stripe :", e);
  return fail("Stripe ne répond pas pour le moment. Réessayez dans un instant.", 502);
};

export async function GET() {
  try {
    const { stripe, customerId } = await ctx();
    return NextResponse.json({ cards: await listCards(stripe, customerId) });
  } catch (e) {
    return handle(e);
  }
}

export async function POST(req: Request) {
  try {
    const { stripe, customerId } = await ctx();
    return NextResponse.json({ url: await addCardSession(stripe, customerId, req.headers.get("origin") ?? new URL(req.url).origin) });
  } catch (e) {
    return handle(e);
  }
}

export async function DELETE(req: Request) {
  const id = new URL(req.url).searchParams.get("id") ?? "";
  if (!/^pm_\w{5,60}$/.test(id)) return fail("Carte inconnue.");
  try {
    const { stripe, customerId } = await ctx();
    await removeCard(stripe, customerId, id);
    return NextResponse.json({ cards: await listCards(stripe, customerId) });
  } catch (e) {
    return handle(e);
  }
}

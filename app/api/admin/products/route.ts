import { revalidatePath, revalidateTag } from "next/cache";
import { NextResponse } from "next/server";
import { isAdmin } from "@/lib/admin-auth";
import { CATALOG_TAG, deleteItem, getItems, upsertItem } from "@/lib/store";
import { sanitizeProduct } from "@/lib/validate";
import type { Item } from "@/lib/catalog";

export const runtime = "nodejs";

const WRITE_ERROR = "Impossible d'enregistrer dans la base de données. Réessayez dans un instant.";
const done = async () => {
  revalidateTag(CATALOG_TAG);
  revalidatePath("/", "layout");
  return NextResponse.json({ items: await getItems() });
};

/** Crée ou modifie un produit. `originalSlug` = ancien slug quand on modifie. */
export async function POST(req: Request) {
  if (!(await isAdmin())) return NextResponse.json({ error: "Non autorisé." }, { status: 401 });
  let body: { product?: unknown; originalSlug?: string | null } = {};
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Requête invalide." }, { status: 400 });
  }
  const r = sanitizeProduct(body.product);
  if ("error" in r) return NextResponse.json({ error: r.error }, { status: 400 });

  try {
    const items = await getItems();
    const idx = body.originalSlug ? items.findIndex((p) => p.slug === body.originalSlug) : -1;
    if (body.originalSlug && idx < 0) return NextResponse.json({ error: "Article introuvable (supprimé depuis ailleurs ?). Rechargez la page." }, { status: 404 });
    if (items.some((p, i) => p.slug === r.product.slug && i !== idx)) return NextResponse.json({ error: "Cette adresse (slug) est déjà utilisée par un autre article." }, { status: 409 });

    const next: Item = { ...r.product, ...(idx >= 0 && items[idx].custom ? { custom: true } : {}) };
    await upsertItem(next, idx >= 0 ? items[idx].slug : null);
  } catch (e) {
    if (e instanceof Error && e.message === "SLUG_TAKEN") return NextResponse.json({ error: "Cette adresse (slug) est déjà utilisée par un autre article." }, { status: 409 });
    console.error(e);
    return NextResponse.json({ error: WRITE_ERROR }, { status: 500 });
  }
  return done();
}

export async function DELETE(req: Request) {
  if (!(await isAdmin())) return NextResponse.json({ error: "Non autorisé." }, { status: 401 });
  const slug = new URL(req.url).searchParams.get("slug");
  try {
    const items = await getItems();
    const target = items.find((p) => p.slug === slug);
    if (!target) return NextResponse.json({ error: "Article introuvable." }, { status: 404 });
    if (target.custom) return NextResponse.json({ error: "Cet article est lié au configurateur : masquez-le plutôt que de le supprimer." }, { status: 400 });
    await deleteItem(target.slug);
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: WRITE_ERROR }, { status: 500 });
  }
  return done();
}

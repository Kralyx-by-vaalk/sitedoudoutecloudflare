import { revalidatePath, revalidateTag } from "next/cache";
import { NextResponse } from "next/server";
import { isAdmin } from "@/lib/admin-auth";
import { newId, sanitizeCover, sanitizeCustomCover, sanitizeSheet, type BookletKind } from "@/lib/booklet-validate";
import { CATALOG_TAG, deleteBookletEntry, getBooklet, reorderBooklet, saveBookletEntry } from "@/lib/store";

export const runtime = "nodejs";

const WRITE_ERROR = "Impossible d'enregistrer dans la base de données. Si c'est la première fois, vérifiez que supabase/schema.sql a bien été relancé dans Supabase.";
const KINDS: BookletKind[] = ["cover", "custom", "sheet"];
const asKind = (v: unknown) => KINDS.find((k) => k === v);

const done = async () => {
  revalidateTag(CATALOG_TAG);
  revalidatePath("/atelier");
  return NextResponse.json({ booklet: await getBooklet() });
};

/** Crée ou modifie une couverture / une page, ou enregistre un nouvel ordre. */
export async function POST(req: Request) {
  if (!(await isAdmin())) return NextResponse.json({ error: "Non autorisé." }, { status: 401 });
  let body: { action?: string; kind?: unknown; item?: unknown; originalId?: string | null; ids?: unknown } = {};
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Requête invalide." }, { status: 400 });
  }
  const kind = asKind(body.kind);
  if (!kind) return NextResponse.json({ error: "Type inconnu." }, { status: 400 });

  try {
    const all = await getBooklet();

    if (body.action === "reorder") {
      const known = kind === "sheet" ? all.sheets.map((s) => s.id) : kind === "cover" ? all.covers.map((c) => c.id) : all.customCovers.map((c) => c.id);
      const ids = Array.isArray(body.ids) ? (body.ids as unknown[]).filter((x): x is string => typeof x === "string") : [];
      if (ids.length !== known.length || !ids.every((id) => known.includes(id)) || new Set(ids).size !== ids.length) {
        return NextResponse.json({ error: "La liste a changé depuis ailleurs. Rechargez la page." }, { status: 409 });
      }
      await reorderBooklet(kind, ids);
      return done();
    }

    const r = kind === "sheet" ? sanitizeSheet(body.item) : kind === "cover" ? sanitizeCover(body.item) : sanitizeCustomCover(body.item);
    if ("error" in r) return NextResponse.json({ error: r.error }, { status: 400 });
    const value = r.value as { name: string };

    const originalId = typeof body.originalId === "string" ? body.originalId : null;
    const existing = [...all.covers, ...all.customCovers, ...all.sheets].find((x) => x.id === originalId);
    const sameList = kind === "sheet" ? all.sheets : [...all.covers, ...all.customCovers];
    if (originalId && !sameList.some((x) => x.id === originalId)) {
      return NextResponse.json({ error: "Introuvable (supprimé depuis ailleurs ?). Rechargez la page." }, { status: 404 });
    }
    // Le panier retrouve les éléments par leur nom : deux éléments du même nom donneraient un prix ambigu.
    const clash = sameList.some((x) => x.id !== originalId && x.name.trim().toLowerCase() === value.name.toLowerCase());
    if (clash) return NextResponse.json({ error: `Une ${kind === "sheet" ? "page" : "couverture"} s'appelle déjà « ${value.name} ». Choisissez un autre nom.` }, { status: 409 });

    const id = existing ? existing.id : newId(value.name, [...all.covers, ...all.customCovers, ...all.sheets].map((x) => x.id));
    await saveBookletEntry(kind, { ...r.value, id } as never, !existing);
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: WRITE_ERROR }, { status: 500 });
  }
  return done();
}

export async function DELETE(req: Request) {
  if (!(await isAdmin())) return NextResponse.json({ error: "Non autorisé." }, { status: 401 });
  const url = new URL(req.url);
  const kind = asKind(url.searchParams.get("kind"));
  const id = url.searchParams.get("id");
  if (!kind || !id) return NextResponse.json({ error: "Requête invalide." }, { status: 400 });
  try {
    await deleteBookletEntry(kind, id);
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: "Impossible de supprimer. Réessayez dans un instant." }, { status: 500 });
  }
  return done();
}

import { revalidatePath, revalidateTag } from "next/cache";
import { NextResponse } from "next/server";
import { isAdmin } from "@/lib/admin-auth";
import { sanitizeShipping } from "@/lib/shipping";
import { CATALOG_TAG, saveShipping } from "@/lib/store";

export const runtime = "nodejs";

export async function POST(req: Request) {
  if (!(await isAdmin())) return NextResponse.json({ error: "Non autorisé." }, { status: 401 });
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Requête invalide." }, { status: 400 });
  }
  const r = sanitizeShipping(body);
  if ("error" in r) return NextResponse.json({ error: r.error }, { status: 400 });
  try {
    await saveShipping(r.config);
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: "Impossible d'enregistrer dans la base de données. Réessayez dans un instant." }, { status: 500 });
  }
  revalidateTag(CATALOG_TAG);
  revalidatePath("/", "layout");
  return NextResponse.json({ config: r.config });
}

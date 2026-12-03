import crypto from "crypto";
import { NextResponse } from "next/server";
import { isAdmin } from "@/lib/admin-auth";
import { adminClient } from "@/lib/supabase";

export const runtime = "nodejs";

const BUCKET = "product-images";
const EXT: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/gif": "gif", "image/avif": "avif" };
const MAX = 6 * 1024 * 1024; // par image (limite du bucket)
const MAX_TOTAL = 4 * 1024 * 1024; // par envoi : Vercel refuse les requêtes de plus de 4,5 Mo

/** Envoie les images dans Supabase Storage (bucket public « product-images ») et renvoie leurs URL publiques. */
export async function POST(req: Request) {
  if (!(await isAdmin())) return NextResponse.json({ error: "Non autorisé." }, { status: 401 });
  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return NextResponse.json({ error: "Envoi invalide." }, { status: 400 });
  }
  const files = form.getAll("files").filter((f): f is File => typeof f !== "string").slice(0, 8);
  if (files.length === 0) return NextResponse.json({ error: "Aucun fichier." }, { status: 400 });
  if (files.reduce((n, f) => n + f.size, 0) > MAX_TOTAL) return NextResponse.json({ error: "Envoi trop lourd : ajoutez les photos en plusieurs fois (4 Mo maximum à la fois)." }, { status: 413 });

  const urls: string[] = [];
  try {
    const storage = adminClient().storage.from(BUCKET);
    for (const f of files) {
      const ext = EXT[f.type];
      if (!ext) return NextResponse.json({ error: `Format non accepté : ${f.name} (JPG, PNG, WebP, GIF ou AVIF).` }, { status: 400 });
      if (f.size > MAX) return NextResponse.json({ error: `${f.name} dépasse 6 Mo.` }, { status: 400 });
      const name = `${crypto.randomUUID()}.${ext}`;
      const { error } = await storage.upload(name, Buffer.from(await f.arrayBuffer()), { contentType: f.type, cacheControl: "31536000", upsert: false });
      if (error) throw error;
      urls.push(storage.getPublicUrl(name).data.publicUrl);
    }
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: "Impossible d'enregistrer l'image. Vérifiez que le bucket « product-images » existe dans Supabase." }, { status: 500 });
  }
  return NextResponse.json({ urls });
}

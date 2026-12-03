/** Réduit les grandes photos (max 1600 px, WebP) avant l'envoi : plus rapide, et évite les limites de taille. */
export async function shrink(file: File): Promise<File> {
  if (file.type === "image/gif" || file.type === "image/avif") return file;
  try {
    const bmp = await createImageBitmap(file);
    const k = Math.min(1, 1600 / Math.max(bmp.width, bmp.height));
    const c = document.createElement("canvas");
    c.width = Math.round(bmp.width * k);
    c.height = Math.round(bmp.height * k);
    c.getContext("2d")!.drawImage(bmp, 0, 0, c.width, c.height);
    const blob = await new Promise<Blob | null>((ok) => c.toBlob(ok, "image/webp", 0.85));
    if (blob && blob.type === "image/webp" && blob.size < file.size) return new File([blob], file.name.replace(/\.\w+$/, "") + ".webp", { type: "image/webp" });
  } catch {}
  return file;
}

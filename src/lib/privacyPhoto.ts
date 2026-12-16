/** Prépare une photo de témoignage dans le navigateur, AVANT l'envoi : la version floutée ou recadrée est la seule
 * qui quitte le téléphone. « visage_floute » brouille (gros pixels) le tiers du haut ; « corps » coupe le tiers du haut. */
export type Privacy = "entiere" | "visage_floute" | "corps";
export const TOP_SHARE = 0.35;

export async function preparePrivacyPhoto(file: File, privacy: Privacy, max = 1400): Promise<Blob> {
  const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  const scale = Math.min(1, max / Math.max(bitmap.width, bitmap.height));
  const w = Math.round(bitmap.width * scale), h = Math.round(bitmap.height * scale);
  const top = privacy === "corps" ? Math.round(h * TOP_SHARE) : 0;
  const canvas = document.createElement("canvas");
  canvas.width = w; canvas.height = h - top;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("canvas");
  ctx.drawImage(bitmap, 0, -top, w, h);
  if (privacy === "visage_floute") {
    // gros pixels sur le haut de la photo (marche sur tous les téléphones, contrairement au filtre de flou)
    const band = Math.round(h * TOP_SHARE);
    const small = document.createElement("canvas");
    small.width = Math.max(1, Math.round(w / 28)); small.height = Math.max(1, Math.round(band / 28));
    const sctx = small.getContext("2d");
    if (!sctx) throw new Error("canvas");
    sctx.drawImage(canvas, 0, 0, w, band, 0, 0, small.width, small.height);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(small, 0, 0, small.width, small.height, 0, 0, w, band);
  }
  bitmap.close();
  const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/jpeg", 0.85));
  if (!blob) throw new Error("toBlob");
  return blob;
}

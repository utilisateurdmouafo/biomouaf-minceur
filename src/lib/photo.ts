import sharp from "sharp";

// Serveur gratuit (512 Mo) : pas de cache d'images et un seul fil, pour ne jamais manquer de mémoire
sharp.cache(false);
sharp.concurrency(1);

export const PHOTO_SIZE = 1200;
export const MIN_SOURCE = 800;
/** En dessous de ce niveau de détail (variance du laplacien), la photo est jugée floue. */
const BLUR_THRESHOLD = 60;

export type PhotoProblem = "trop_petite" | "floue";

/**
 * Prépare une photo produit : carré 1:1 de 1200 × 1200 px, produit centré sur fond clair uni, WebP.
 * Signale les sources trop petites (< 800 px) ou floues, à refaire.
 */
export async function prepareProductPhoto(input: Buffer): Promise<{ webp: Buffer; problems: PhotoProblem[] }> {
  const img = sharp(input, { failOn: "error", limitInputPixels: 40_000_000 }).rotate();
  const meta = await img.metadata();
  const problems: PhotoProblem[] = [];
  if (Math.min(meta.width ?? 0, meta.height ?? 0) < MIN_SOURCE) problems.push("trop_petite");

  // Netteté : variance de la réponse au laplacien sur une version 512 px en niveaux de gris
  const { data } = await sharp(input, { limitInputPixels: 40_000_000 }).rotate().resize(512, 512, { fit: "inside" }).greyscale()
    .convolve({ width: 3, height: 3, kernel: [0, 1, 0, 1, -4, 1, 0, 1, 0], offset: 128 })
    .raw().toBuffer({ resolveWithObject: true });
  let sum = 0, sq = 0;
  for (const v of data) { sum += v; sq += v * v; }
  const mean = sum / data.length;
  if (sq / data.length - mean * mean < BLUR_THRESHOLD) problems.push("floue");

  const inner = Math.round(PHOTO_SIZE * 0.92);
  const webp = await img
    .flatten({ background: "#ffffff" })
    .resize(inner, inner, { fit: "contain", background: "#ffffff" })
    .extend({ top: (PHOTO_SIZE - inner) / 2, bottom: (PHOTO_SIZE - inner) / 2, left: (PHOTO_SIZE - inner) / 2, right: (PHOTO_SIZE - inner) / 2, background: "#ffffff" })
    .webp({ quality: 82 })
    .toBuffer();
  return { webp, problems };
}

"use client";
import { shrinkPhoto } from "@/lib/shrinkPhoto";
import { uploadPhotos } from "./actions";

/** Envoie les photos une par une, réduites dans le navigateur. S'arrête à la première erreur. */
export async function sendPhotos(productId: string, files: File[], onProgress?: (n: number, total: number) => void) {
  const warnings: string[] = [];
  let added = 0;
  for (const [i, original] of files.entries()) {
    onProgress?.(i + 1, files.length);
    const fd = new FormData();
    fd.set("product_id", productId);
    fd.set("photos", await shrinkPhoto(original));
    let r: { ok: boolean; message?: string };
    try { r = (await uploadPhotos(null, fd)) ?? { ok: false }; } catch { r = { ok: false, message: "upload" }; }
    if (!r.ok) return { added, warnings, failed: { name: original.name, message: r.message ?? "error" } };
    added++;
    if (r.message?.startsWith("warn:")) warnings.push(r.message.slice(5));
  }
  return { added, warnings, failed: null };
}

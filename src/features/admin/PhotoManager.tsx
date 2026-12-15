"use client";
import Image from "next/image";
import { useTransition } from "react";
import { useTranslations } from "next-intl";
import { deletePhoto, movePhoto, uploadPhotos } from "./actions";
import { AdminForm } from "./AdminForm";

export function PhotoManager({ productId, images }: { productId: string; images: { id: string; url: string }[] }) {
  const t = useTranslations("admin");
  const [pending, start] = useTransition();
  return (
    <section className="space-y-3">
      <h2 className="font-semibold">{t("photos")}</h2>
      {images.length === 0 ? <p className="text-sm text-ink/60">{t("noPhotos")}</p> : (
        <ul className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {images.map((img, i) => (
            <li key={img.id} className="card space-y-2 p-2" data-testid="photo">
              <div className="relative aspect-square overflow-hidden rounded-lg bg-white">
                <Image src={img.url} alt="" fill sizes="200px" className="object-cover" />
                {i === 0 && <span className="absolute left-1 top-1 rounded-full bg-primary px-2 text-[11px] font-semibold text-white">{t("mainPhoto")}</span>}
              </div>
              <div className="flex justify-between gap-1">
                <button type="button" className="btn min-h-8 px-2 text-xs ring-1 ring-black/10" disabled={pending || i === 0} aria-label={t("moveUp")} onClick={() => start(() => movePhoto(img.id, -1))}>←</button>
                <button type="button" className="btn min-h-8 px-2 text-xs ring-1 ring-black/10" disabled={pending || i === images.length - 1} aria-label={t("moveDown")} onClick={() => start(() => movePhoto(img.id, 1))}>→</button>
                <button type="button" className="btn min-h-8 px-2 text-xs text-red-700 underline" disabled={pending} onClick={() => start(() => deletePhoto(img.id))}>{t("delete")}</button>
              </div>
            </li>
          ))}
        </ul>
      )}
      <AdminForm action={uploadPhotos} submit={t("addPhotos")} resetOnSuccess>
        <input type="hidden" name="product_id" value={productId} />
        <input type="file" name="photos" accept="image/jpeg,image/png,image/webp" multiple required className="block w-full text-sm" />
        <p className="text-xs text-ink/60">{t("photoHelp")}</p>
      </AdminForm>
    </section>
  );
}

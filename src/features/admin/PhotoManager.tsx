"use client";
import Image from "next/image";
import { useRef, useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { useRouter } from "@/i18n/navigation";
import { toast } from "@/lib/toast";
import { deletePhoto, movePhoto } from "./actions";
import { sendPhotos } from "./sendPhotos";

export function PhotoManager({ productId, images }: { productId: string; images: { id: string; url: string }[] }) {
  const t = useTranslations("admin");
  const [pending, start] = useTransition();
  return (
    <section className="space-y-3">
      <h2 className="font-semibold">{t("photos")}</h2>
      {images.length === 0 ? <p className="text-sm text-ink/70">{t("noPhotos")}</p> : (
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
      <PhotoUploader productId={productId} />
    </section>
  );
}

/** Envoi des photos une par une, réduites dans le navigateur, avec la progression et les erreurs lisibles. */
function PhotoUploader({ productId }: { productId: string }) {
  const t = useTranslations("admin");
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  async function send(e: React.FormEvent) {
    e.preventDefault();
    const files = [...(input.current?.files ?? [])];
    if (!files.length) return setMsg({ ok: false, text: t("errors.nofile") });
    setMsg(null);
    const { added, warnings, failed } = await sendPhotos(productId, files, (n, total) => setBusy(t("photoProgress", { n, total })));
    if (failed) setMsg({ ok: false, text: `${failed.name} : ${t(`errors.${failed.message}` as "errors.error")}` });
    setBusy(null);
    if (added) {
      toast(t("photosAdded", { n: added }));
      if (input.current) input.current.value = "";
      if (warnings.length) setMsg({ ok: true, text: t("photoWarning", { list: warnings.join(" · ") }) });
      router.refresh();
    }
  }

  return (
    <form onSubmit={send} className="card space-y-3 p-4" data-testid="photo-upload">
      <input ref={input} type="file" name="photos" accept="image/*" multiple required disabled={!!busy}
        className="block w-full text-sm file:mr-3 file:rounded-full file:border-0 file:bg-primary/10 file:px-4 file:py-2 file:font-semibold file:text-primary" />
      <p className="text-xs text-ink/60">{t("photoHelp")}</p>
      {msg && <p role={msg.ok ? "status" : "alert"} className={msg.ok ? "text-sm text-accent" : "text-sm text-red-700"}>{msg.text}</p>}
      <button className="btn-primary w-full sm:w-auto" disabled={!!busy}>{busy ?? t("addPhotos")}</button>
    </form>
  );
}

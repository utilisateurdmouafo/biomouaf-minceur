"use client";
import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { useRouter } from "@/i18n/navigation";
import { createClient } from "@/lib/supabase/browser";
import { preparePrivacyPhoto, type Privacy } from "@/lib/privacyPhoto";
import { toast } from "@/lib/toast";
import { submitStaffTestimonial, submitTestimonial } from "./actions";

/** Formulaire de témoignage : photos avant/après préparées sur le téléphone (floutées ou recadrées si demandé),
 * envoyées dans l'espace privé, puis le témoignage part « en attente » de validation. */
export function ShareTestimonialForm({ productId, slug, userId, defaultName, products }: {
  productId: string; slug: string; userId: string; defaultName: string;
  /** Mode équipe : liste des produits possibles ; le témoignage est publié tout de suite. */
  products?: { id: string; name: string }[];
}) {
  const staff = !!products;
  const t = useTranslations("testimonials");
  const router = useRouter();
  const [files, setFiles] = useState<{ before?: File; after?: File }>({});
  const [privacy, setPrivacy] = useState<Privacy>("entiere");
  const [previews, setPreviews] = useState<{ before?: string; after?: string }>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);

  // Aperçu de la photo telle qu'elle sera publiée (après flou ou recadrage)
  useEffect(() => {
    let urls: string[] = [];
    let cancelled = false;
    (async () => {
      const next: { before?: string; after?: string } = {};
      for (const k of ["before", "after"] as const) {
        const f = files[k];
        if (!f) continue;
        try { next[k] = URL.createObjectURL(await preparePrivacyPhoto(f, privacy, 600)); } catch { /* aperçu impossible : on n'affiche rien */ }
      }
      urls = Object.values(next).filter(Boolean) as string[];
      if (!cancelled) setPreviews(next);
    })();
    return () => { cancelled = true; urls.forEach((u) => URL.revokeObjectURL(u)); };
  }, [files, privacy]);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    if (!files.before || !files.after) return;
    setBusy(true); setError(false);
    try {
      const supabase = createClient();
      const stamp = crypto.randomUUID();
      const paths = { before: `${userId}/${stamp}-avant.jpg`, after: `${userId}/${stamp}-apres.jpg` };
      for (const k of ["before", "after"] as const) {
        const blob = await preparePrivacyPhoto(files[k]!, privacy);
        const { error: up } = await supabase.storage.from("temoignages").upload(paths[k], blob, { contentType: "image/jpeg" });
        if (up) throw up;
      }
      const send = staff ? submitStaffTestimonial : submitTestimonial;
      const res = await send({
        product_id: staff ? String(form.get("product_id") ?? "") : productId,
        display_name: String(form.get("display_name") ?? ""),
        city: String(form.get("city") ?? ""),
        duration: String(form.get("duration") ?? ""),
        body: String(form.get("body") ?? ""),
        before_path: paths.before, after_path: paths.after,
        privacy, consent: form.get("consent") === "on",
      } as Parameters<typeof submitTestimonial>[0] & Parameters<typeof submitStaffTestimonial>[0]);
      if (!res.ok) {
        await supabase.storage.from("temoignages").remove([paths.before, paths.after]);
        throw new Error("refusé");
      }
      toast(staff ? t("staffSent") : t("sent"));
      router.push(staff ? "/pro/temoignages" : `/produit/${slug}`);
      router.refresh();
    } catch {
      setError(true);
      setBusy(false);
    }
  }

  const field = "block space-y-1 text-sm font-medium";
  return (
    <form onSubmit={onSubmit} className="card space-y-3 p-4" data-testid="testimonial-form">
      {staff && (
        <label className={field}>{t("product")}
          <select name="product_id" required className="input" data-testid="testimonial-product">
            {products!.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
        </label>
      )}
      <div className="grid gap-3 sm:grid-cols-2">
        <label className={field}>{t("displayName")}
          <input name="display_name" required maxLength={40} defaultValue={defaultName} placeholder={t("displayNameHint")} className="input" />
        </label>
        <label className={field}>{t("city")}
          <input name="city" maxLength={60} className="input" />
        </label>
      </div>
      <label className={field}>{t("duration")}
        <input name="duration" required maxLength={40} placeholder={t("durationHint")} className="input" />
      </label>
      <label className={field}>{t("body")}
        <textarea name="body" required minLength={10} maxLength={600} rows={4} placeholder={t("bodyHint")} className="input py-2" />
      </label>
      <div className="grid grid-cols-2 gap-3">
        {(["before", "after"] as const).map((k) => (
          <label key={k} className={field}>
            {k === "before" ? t("photoBefore") : t("photoAfter")}
            <input
              type="file" accept="image/*" required name={`photo_${k}`} data-testid={`photo-${k}`}
              onChange={(e) => setFiles((f) => ({ ...f, [k]: e.target.files?.[0] }))}
              className="block w-full text-xs file:mr-2 file:rounded-full file:border-0 file:bg-primary/10 file:px-3 file:py-2 file:text-primary"
            />
            {previews[k] && (
              // eslint-disable-next-line @next/next/no-img-element -- aperçu local
              <img src={previews[k]} alt={t("preview")} className="mt-1 aspect-[4/5] w-full rounded-lg object-cover" data-testid={`preview-${k}`} />
            )}
          </label>
        ))}
      </div>
      <fieldset className="space-y-1.5">
        <legend className="text-sm font-medium">{t("privacy")}</legend>
        {([["entiere", t("privacyFull")], ["visage_floute", t("privacyBlur")], ["corps", t("privacyBody")]] as const).map(([v, label]) => (
          <label key={v} className="flex items-center gap-2 text-sm">
            <input type="radio" name="privacy" value={v} checked={privacy === v} onChange={() => setPrivacy(v)} className="size-4 accent-[var(--color-primary)]" /> {label}
          </label>
        ))}
      </fieldset>
      <label className="flex items-start gap-2 rounded-xl bg-bg p-3 text-sm">
        <input type="checkbox" name="consent" required className="mt-0.5 size-5 shrink-0 accent-[var(--color-primary)]" data-testid="consent" />
        <span>{staff ? t("staffConsent") : t("consent")}</span>
      </label>
      {error && <p role="alert" className="text-sm text-red-700">{t("error")}</p>}
      <button type="submit" disabled={busy || !files.before || !files.after} className="btn-primary w-full" data-testid="send-testimonial">
        {busy ? t("sending") : t("send")}
      </button>
    </form>
  );
}

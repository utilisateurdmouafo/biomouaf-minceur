"use client";
import Image from "next/image";
import { useMemo, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { formatFcfa } from "@/lib/money";
import { useRouter } from "@/i18n/navigation";
import { toast } from "@/lib/toast";
import { Field } from "./AdminForm";
import { saveProduct } from "./actions";
import { sendPhotos } from "./sendPhotos";
import { PromoFields } from "./PromoFields";

export type AdminProduct = { id: string; name: string; price: number; salePrice: number; promoPercent: number; isNew: boolean; active: boolean; example: boolean; img: string | null; spaceId: string | null; spaceName: string | null; stock: number; stocks: { shop: string; qty: number }[] };

/** Liste des produits du gérant : recherche, filtre par espace, pastille visible/caché, stock, et ajout dans un panneau. */
export function ProductsManager({ products, spaces }: { products: AdminProduct[]; spaces: { id: string; name: string }[] }) {
  const t = useTranslations("admin");
  const [q, setQ] = useState("");
  const [space, setSpace] = useState("");
  const dialog = useRef<HTMLDialogElement>(null);
  const shown = useMemo(() => {
    const needle = q.trim().toLocaleLowerCase("fr").normalize("NFD").replace(/\p{Diacritic}/gu, "");
    return products.filter((p) =>
      (!space || (space === "none" ? !p.spaceId : p.spaceId === space)) &&
      (!needle || p.name.toLocaleLowerCase("fr").normalize("NFD").replace(/\p{Diacritic}/gu, "").includes(needle)));
  }, [products, q, space]);

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-xl font-bold text-primary">{t("productsTitle")}</h1>
          <p className="text-xs text-ink/60">{t("countProducts", { n: products.length })}</p>
        </div>
        <button type="button" className="btn-primary min-h-10 shrink-0 px-4" onClick={() => dialog.current?.showModal()} data-testid="add-product">
          <span aria-hidden className="text-lg leading-none">+</span> {t("addProduct")}
        </button>
      </div>

      <div className="grid gap-2 sm:grid-cols-[1fr_14rem]">
        <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("search")} aria-label={t("search")} className="input min-w-0" data-testid="product-search" />
        <select value={space} onChange={(e) => setSpace(e.target.value)} aria-label={t("space")} className="input" data-testid="product-space-filter">
          <option value="">{t("allSpaces")}</option>
          {spaces.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          <option value="none">{t("noSpace")}</option>
        </select>
      </div>

      {shown.length === 0 ? (
        <p className="card p-4 text-sm text-ink/70">{products.length === 0 ? t("noProducts") : t("noResult")}</p>
      ) : (
        <ul className="space-y-2">
          {shown.map((p) => (
            <li key={p.id}>
              <Link href={`/pro/gerant/produits/${p.id}`} className="card card-lift press flex items-start gap-3 p-3" data-testid="admin-product">
                <div className="relative size-14 shrink-0 overflow-hidden rounded-xl bg-black/5">
                  {p.img && <Image src={p.img} alt="" fill sizes="56px" className="object-cover" />}
                </div>
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex items-start gap-2">
                    <p className="line-clamp-2 min-w-0 flex-1 break-words text-[15px] font-semibold leading-snug">{p.name}</p>
                    <span className={`mt-0.5 inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium ${p.active ? "bg-primary/10 text-primary" : "bg-black/5 text-ink/60"}`} data-testid="product-status">
                      <span aria-hidden className={`size-1.5 rounded-full ${p.active ? "bg-primary" : "bg-ink/40"}`} />
                      {p.active ? t("active") : t("hidden")}
                    </span>
                  </div>
                  <p className="flex flex-wrap items-baseline gap-x-1.5 text-sm">
                    <span className="font-semibold text-accent">{formatFcfa(p.salePrice)}</span>
                    {p.promoPercent > 0 && <><s className="text-xs text-ink/50">{formatFcfa(p.price)}</s><span className="rounded-full bg-accent px-1.5 text-[11px] font-bold text-white">-{p.promoPercent} %</span></>}
                    {p.isNew && <span className="rounded-full bg-primary px-1.5 text-[11px] font-bold text-white">{t("markNew")}</span>}
                  </p>
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-ink/60">
                    <span data-testid="product-stocks">
                      {t("stockLabel")}{" "}
                      {p.stocks.map((s, k) => (
                        <span key={s.shop} className={s.qty === 0 ? "font-semibold text-red-700" : undefined}>{k > 0 && " · "}{s.shop} {s.qty}</span>
                      ))}
                    </span>
                    <span aria-hidden>·</span>
                    <span>{p.spaceName ?? t("noSpace")}</span>
                    {p.example && <span className="rounded-full bg-accent/15 px-2 py-0.5 font-medium text-accent">{t("example")}</span>}
                  </div>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}

      <dialog ref={dialog} aria-labelledby="new-product-title" data-testid="new-product-panel"
        className="sheet m-0 mt-auto w-full max-w-none rounded-t-3xl bg-white p-0 shadow-2xl backdrop:bg-black/40 sm:m-auto sm:max-w-md sm:rounded-3xl"
        onClick={(e) => { if (e.target === e.currentTarget) dialog.current?.close(); }}>
        <div className="space-y-3 p-4 pb-6">
          <div className="flex items-center justify-between gap-2">
            <h2 id="new-product-title" className="text-lg font-bold">{t("newProduct")}</h2>
            <button type="button" onClick={() => dialog.current?.close()} aria-label={t("close")} className="grid size-9 place-items-center rounded-full text-xl text-ink/60 hover:bg-black/5">×</button>
          </div>
          <NewProductForm spaces={spaces} defaultSpace={space && space !== "none" ? space : ""} position={products.length} />
        </div>
      </dialog>
    </div>
  );
}

/** Création d'un produit avec ses photos : le produit est créé, puis les photos (réduites) partent une par une. */
function NewProductForm({ spaces, defaultSpace, position }: { spaces: { id: string; name: string }[]; defaultSpace: string; position: number }) {
  const t = useTranslations("admin");
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [count, setCount] = useState(0);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const files = [...((form.elements.namedItem("photos") as HTMLInputElement).files ?? [])];
    const fd = new FormData(form);
    fd.delete("photos");
    setError(null);
    setBusy(t("saving"));
    let r: { ok: boolean; message?: string; id?: string };
    try { r = (await saveProduct(null, fd)) ?? { ok: false }; } catch { r = { ok: false, message: "upload" }; }
    if (!r.ok || !r.id) { setBusy(null); return setError(t(`errors.${r.message ?? "error"}` as "errors.error")); }
    let note = t("saved");
    if (files.length) {
      const sent = await sendPhotos(r.id, files, (n, total) => setBusy(t("photoProgress", { n, total })));
      if (sent.added) note = t("photosAdded", { n: sent.added });
      if (sent.failed) note = `${t("saved")} ${sent.failed.name} : ${t(`errors.${sent.failed.message}` as "errors.error")}`;
    }
    toast(note);
    router.push(`/pro/gerant/produits/${r.id}`);
  }

  return (
    <form onSubmit={submit} className="space-y-3" data-testid="new-product">
      <Field label={t("nameFr")}><input name="name_fr" required className="input" /></Field>
      <div className="grid grid-cols-2 gap-2">
        <Field label={t("price")}><input name="price_fcfa" type="number" min={0} step={50} required inputMode="numeric" className="input" /></Field>
        <Field label={t("space")}>
          <select name="category_id" className="input" defaultValue={defaultSpace}>
            <option value="">{t("noSpace")}</option>
            {spaces.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
        </Field>
      </div>
      <PromoFields />
      <Field label={t("photos")}>
        <input type="file" name="photos" accept="image/*" multiple onChange={(e) => setCount(e.target.files?.length ?? 0)}
          className="block w-full text-sm file:mr-3 file:rounded-full file:border-0 file:bg-primary/10 file:px-4 file:py-2 file:font-semibold file:text-primary" />
      </Field>
      <p className="text-xs text-ink/60">{count ? t("photosChosen", { n: count }) : t("photoHelp")}</p>
      <input type="hidden" name="name_en" value="" /><input type="hidden" name="desc_fr" value="" /><input type="hidden" name="desc_en" value="" />
      <input type="hidden" name="position" value={position} /><input type="hidden" name="active" value="false" />
      <p className="text-xs text-ink/60">{t("newProductHelp")}</p>
      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
      <button className="btn-primary w-full sm:w-auto" disabled={!!busy}>{busy ?? t("create")}</button>
    </form>
  );
}

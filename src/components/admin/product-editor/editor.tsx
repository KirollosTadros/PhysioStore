"use client";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, CheckCircle2, CircleAlert, Loader2, Lock, Plus, RotateCcw, Trash2 } from "lucide-react";
import { useLocale } from "next-intl";
import { useTranslations } from "@/i18n/translate";
import { Link, useRouter } from "@/i18n/navigation";
import { Badge, PRODUCT_STATUS_TONE } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { inputClasses } from "@/components/ui/field";
import { formatAmount, parseEgpToPiasters } from "@/lib/money";
import { cn } from "@/lib/utils";
import type { AdminProduct, EditorOptions, ProductStatus } from "@/lib/server/admin-products";
import { ImageManager, imageFromPath, type ImageItem } from "./image-manager";
import { ProductPreview } from "./preview";
import { westernDigits } from "@/lib/digits";

interface Spec {
  key: string;
  labelAr: string;
  labelEn: string;
  valueAr: string;
  valueEn: string;
}
interface ProviderRow {
  key: string;
  providerId: string;
  cost: string;
  isPreferred: boolean;
}
interface FormState {
  nameAr: string;
  nameEn: string;
  shortAr: string;
  shortEn: string;
  descriptionAr: string;
  descriptionEn: string;
  priceMin: string;
  priceMax: string;
  categoryIds: string[];
  brandId: string;
  bodyPartIds: string[];
  warrantyMonths: string;
  modelNumber: string;
  sku: string;
  slug: string;
  availability: "available" | "on_request" | "unavailable";
  isFeatured: boolean;
  specs: Spec[];
  providers: ProviderRow[];
}

type FieldName =
  | "nameAr" | "nameEn" | "shortAr" | "shortEn" | "descriptionAr" | "descriptionEn"
  | "priceMin" | "priceMax" | "categoryIds" | "images" | "warrantyMonths" | "slug" | "sku";

const REQUIRED: { field: FieldName; missingKey: string }[] = [
  { field: "images", missingKey: "images" },
  { field: "nameAr", missingKey: "name_ar" },
  { field: "nameEn", missingKey: "name_en" },
  { field: "shortAr", missingKey: "short_ar" },
  { field: "shortEn", missingKey: "short_en" },
  { field: "descriptionAr", missingKey: "description_ar" },
  { field: "descriptionEn", missingKey: "description_en" },
  { field: "priceMin", missingKey: "price_min" },
  { field: "priceMax", missingKey: "price_max" },
  { field: "categoryIds", missingKey: "categories" },
];

const uid = () => Math.random().toString(36).slice(2);
const egp = (p: number | null) => (p == null ? "" : String(p / 100).replace(/\.0+$/, ""));
const fid = (f: string) => `f-${f}`;

function initialState(p: AdminProduct | null): FormState {
  return {
    nameAr: p?.nameAr ?? "",
    nameEn: p?.nameEn ?? "",
    shortAr: p?.shortAr ?? "",
    shortEn: p?.shortEn ?? "",
    descriptionAr: p?.descriptionAr ?? "",
    descriptionEn: p?.descriptionEn ?? "",
    priceMin: egp(p?.priceMin ?? null),
    priceMax: egp(p?.priceMax ?? null),
    categoryIds: p?.categoryIds ?? [],
    brandId: p?.brandId ?? "",
    bodyPartIds: p?.bodyPartIds ?? [],
    warrantyMonths: p?.warrantyMonths != null ? String(p.warrantyMonths) : "",
    modelNumber: p?.modelNumber ?? "",
    sku: p?.sku ?? "",
    slug: p?.slug ?? "",
    availability: p?.availability ?? "available",
    isFeatured: p?.isFeatured ?? false,
    specs: (p?.specs ?? []).map((s) => ({ key: uid(), ...s })),
    providers: (p?.providers ?? []).map((x) => ({ key: uid(), providerId: x.providerId, cost: egp(x.lastCost), isPreferred: x.isPreferred })),
  };
}

function payloadOf(f: FormState, images: ImageItem[]) {
  const int = (v: string) => (v.trim() === "" ? null : Number(westernDigits(v).trim()));
  return {
    nameAr: f.nameAr,
    nameEn: f.nameEn,
    shortAr: f.shortAr,
    shortEn: f.shortEn,
    descriptionAr: f.descriptionAr,
    descriptionEn: f.descriptionEn,
    priceMin: f.priceMin.trim() ? parseEgpToPiasters(f.priceMin) : null,
    priceMax: f.priceMax.trim() ? parseEgpToPiasters(f.priceMax) : null,
    categoryIds: f.categoryIds,
    brandId: f.brandId || null,
    bodyPartIds: f.bodyPartIds,
    warrantyMonths: int(f.warrantyMonths),
    modelNumber: f.modelNumber.trim() || null,
    sku: f.sku.trim() || null,
    slug: f.slug.trim(),
    availability: f.availability,
    isFeatured: f.isFeatured,
    specs: f.specs.map(({ labelAr, labelEn, valueAr, valueEn }) => ({ labelAr, labelEn, valueAr, valueEn })).filter((s) => s.labelAr || s.labelEn || s.valueAr || s.valueEn),
    images: images.filter((i) => i.state === "ready" && i.path).map((i) => ({ path: i.path!, altAr: i.altAr || null, altEn: i.altEn || null })),
    providers: f.providers.filter((x) => x.providerId).map((x) => ({ providerId: x.providerId, lastCost: x.cost.trim() ? parseEgpToPiasters(x.cost) : null, isPreferred: x.isPreferred })),
  };
}

export function ProductEditor({ product, options, notice }: { product: AdminProduct | null; options: EditorOptions; notice?: string }) {
  const t = useTranslations("admin.editor");
  const tp = useTranslations("admin.products");
  const ta = useTranslations("availability");
  const locale = useLocale();
  const ar = locale === "ar";
  const router = useRouter();

  const [status, setStatus] = useState<ProductStatus>(product?.status ?? "draft");
  const [form, setForm] = useState<FormState>(() => initialState(product));
  const [images, setImages] = useState<ImageItem[]>(() => (product?.images ?? []).map(imageFromPath));
  const [errors, setErrors] = useState<Partial<Record<FieldName, string>>>({});
  const [banner, setBanner] = useState<{ tone: "success" | "danger"; text: string } | null>(
    notice === "duplicated" ? { tone: "success", text: tp("duplicated") } : notice === "created" ? { tone: "success", text: t("savedDraft") } : notice === "published" ? { tone: "success", text: t("publishedNow") } : null,
  );
  const [busy, setBusy] = useState<null | "draft" | "publish" | "save" | "unpublish" | "restore">(null);
  const [baseline, setBaseline] = useState(() => JSON.stringify(payloadOf(initialState(product), (product?.images ?? []).map(imageFromPath))));
  const bannerRef = useRef<HTMLDivElement>(null);

  const payload = useMemo(() => payloadOf(form, images), [form, images]);
  const dirty = JSON.stringify(payload) !== baseline;
  const uploading = images.some((i) => i.state === "uploading");
  const archived = status === "archived";

  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const set = <K extends keyof FormState>(k: K, v: FormState[K]) => {
    setForm((f) => ({ ...f, [k]: v }));
    if (errors[k as FieldName]) setErrors((e) => ({ ...e, [k]: undefined }));
  };

  const missing = REQUIRED.filter(({ field }) => {
    if (field === "images") return payload.images.length === 0;
    if (field === "categoryIds") return form.categoryIds.length === 0;
    if (field === "priceMin" || field === "priceMax") return payload[field] == null;
    return !String(form[field]).trim();
  });

  function localErrors(publishing: boolean) {
    const e: Partial<Record<FieldName, string>> = {};
    for (const f of ["priceMin", "priceMax"] as const) {
      const v = form[f].trim();
      if (v && (parseEgpToPiasters(v) == null || parseEgpToPiasters(v) === 0)) e[f] = t("errors.pricePositive");
    }
    if (!e.priceMax && payload.priceMin != null && payload.priceMax != null && payload.priceMax < payload.priceMin) e.priceMax = t("errors.priceOrder");
    if (form.warrantyMonths.trim() && !/^\d{1,3}$/.test(form.warrantyMonths.trim())) e.warrantyMonths = t("errors.number");
    if (form.slug.trim() && !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(form.slug.trim())) e.slug = t("errors.slug");
    if (publishing) for (const m of missing) e[m.field] ??= t("errors.required");
    return e;
  }

  function showErrors(e: Partial<Record<FieldName, string>>) {
    setErrors(e);
    setBanner({ tone: "danger", text: t("fixErrors") });
    const first = [...REQUIRED.map((r) => r.field), "warrantyMonths", "slug", "sku"].find((f) => e[f as FieldName]);
    requestAnimationFrame(() => {
      const el = first ? document.getElementById(fid(first)) : null;
      if (el) {
        el.scrollIntoView({ block: "center", behavior: "smooth" });
        el.focus({ preventScroll: true });
      }
    });
  }

  function serverErrors(fields: Record<string, string>) {
    const e: Partial<Record<FieldName, string>> = {};
    for (const [k, v] of Object.entries(fields)) {
      const key = k as FieldName;
      e[key] =
        v === "priceOrder" ? t("errors.priceOrder")
        : key === "slug" ? t("errors.slug")
        : key === "sku" ? t("errors.sku")
        : v === "tooMany" ? t("tooMany")
        : t("errors.required");
    }
    return e;
  }

  async function submit(kind: "draft" | "publish" | "save" | "unpublish") {
    const publishing = kind === "publish" || (kind === "save" && status === "published");
    const e = localErrors(publishing);
    if (Object.keys(e).length) return showErrors(e);
    setBusy(kind);
    setBanner(null);
    const target: ProductStatus | undefined = kind === "publish" ? "published" : kind === "draft" || kind === "unpublish" ? "draft" : undefined;
    try {
      const res = await fetch(product ? `/api/v1/admin/products/${product.id}` : "/api/v1/admin/products", {
        method: product ? "PATCH" : "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ ...payload, ...(target ? { status: target } : {}) }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        const fields = body?.error?.fields ?? {};
        if (Object.keys(fields).length) return showErrors(serverErrors(fields));
        setBanner({ tone: "danger", text: t("genericError") });
        return;
      }
      const data = body.data as { id: string; slug: string; status: ProductStatus };
      setErrors({});
      if (!product) {
        router.replace(`/admin/products/${data.id}?notice=${data.status === "published" ? "published" : "created"}`);
        return;
      }
      setStatus(data.status);
      setForm((f) => ({ ...f, slug: data.slug }));
      setBaseline(JSON.stringify({ ...payload, slug: data.slug }));
      setBanner({
        tone: "success",
        text: kind === "publish" ? t("publishedNow") : kind === "unpublish" ? t("unpublished") : data.status === "published" ? t("savedPublished") : t("savedDraft"),
      });
      router.refresh();
    } catch {
      setBanner({ tone: "danger", text: t("genericError") });
    } finally {
      setBusy(null);
      requestAnimationFrame(() => bannerRef.current?.focus());
    }
  }

  async function restore() {
    if (!product) return;
    setBusy("restore");
    const res = await fetch(`/api/v1/admin/products/${product.id}/restore`, { method: "POST" });
    setBusy(null);
    if (res.ok) {
      setStatus("draft");
      setBanner({ tone: "success", text: tp("restored") });
      router.refresh();
    } else setBanner({ tone: "danger", text: t("genericError") });
  }

  const brandName = options.brands.find((b) => b.id === form.brandId)?.name ?? null;
  const previewData = () => ({
    ...payload,
    brand: brandName,
    images: images.filter((i) => i.state === "ready").map((i) => ({ src: i.preview, altAr: i.altAr, altEn: i.altEn })),
  });

  const Back = ar ? ArrowRight : ArrowLeft;
  const title = (ar ? form.nameAr : form.nameEn) || (ar ? form.nameEn : form.nameAr) || (product ? tp("noName") : t("newTitle"));
  const disabled = archived || busy != null;

  const actions = archived ? (
    <Button type="button" onClick={restore} disabled={busy != null}>
      {busy === "restore" ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <RotateCcw className="h-4 w-4" aria-hidden="true" />}
      {tp("restore")}
    </Button>
  ) : (
    <>
      <ProductPreview data={previewData} />
      {status === "published" ? (
        <>
          <Button type="button" variant="secondary" onClick={() => submit("unpublish")} disabled={disabled || uploading}>
            {busy === "unpublish" && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
            {t("unpublish")}
          </Button>
          <Button type="button" onClick={() => submit("save")} disabled={disabled || uploading}>
            {busy === "save" && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
            {t("saveChanges")}
          </Button>
        </>
      ) : (
        <>
          <Button type="button" variant="secondary" onClick={() => submit("draft")} disabled={disabled || uploading}>
            {busy === "draft" && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
            {t("saveDraft")}
          </Button>
          <Button type="button" onClick={() => submit("publish")} disabled={disabled || uploading}>
            {busy === "publish" && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
            {t("publish")}
          </Button>
        </>
      )}
    </>
  );

  return (
    <div className="pb-24 md:pb-10">
      {/* Title bar */}
      <div className="sticky top-14 z-20 border-b border-border bg-surface/95 backdrop-blur lg:top-0">
        <div className="mx-auto flex max-w-[1240px] flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3 md:px-8">
          <div className="flex min-w-0 flex-1 items-center gap-2">
            <Link href="/admin/products" className="grid h-10 w-10 shrink-0 place-items-center rounded-full text-muted hover:bg-primary-tint hover:text-ink" aria-label={t("back")}>
              <Back className="h-5 w-5" aria-hidden="true" />
            </Link>
            <div className="min-w-0">
              <h1 className="truncate text-[19px] font-semibold leading-tight md:text-[22px]">{title}</h1>
              <p className="flex flex-wrap items-center gap-2 text-[13px] text-muted">
                <Badge tone={PRODUCT_STATUS_TONE[status]}>{tp(`status.${status}`)}</Badge>
                {dirty && !archived && <span className="font-medium text-warning-fg">{t("unsaved")}</span>}
              </p>
            </div>
          </div>
          <div className="hidden flex-wrap items-center gap-2 md:flex">{actions}</div>
        </div>
      </div>

      <div className="mx-auto max-w-[1240px] px-4 pt-5 md:px-8 md:pt-6">
        <div ref={bannerRef} tabIndex={-1} aria-live="polite" className="outline-none">
          {banner && (
            <p className={cn("mb-5 flex items-start gap-2 rounded-[10px] px-4 py-3 text-[15px] font-medium", banner.tone === "success" ? "bg-success-bg text-success-fg" : "bg-danger-bg text-danger-fg")}>
              {banner.tone === "success" ? <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" /> : <CircleAlert className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />}
              {banner.text}
            </p>
          )}
          {archived && <p className="mb-5 rounded-[10px] bg-warning-bg px-4 py-3 text-[15px] font-medium text-warning-fg">{t("archivedNotice")}</p>}
        </div>

        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_300px]">
          <fieldset disabled={archived} className="min-w-0 space-y-6">
            <Card title={t("sectionImages")} required>
              <ImageManager images={images} setImages={setImages} error={errors.images} fieldId={fid("images")} />
            </Card>

            <Card title={t("sectionText")} required>
              <div className="grid gap-x-6 gap-y-5 md:grid-cols-2">
                {(["ar", "en"] as const).map((lng) => {
                  const S = lng === "ar" ? "Ar" : "En";
                  const dir = lng === "ar" ? "rtl" : "ltr";
                  return (
                    <div key={lng} className="space-y-4" lang={lng}>
                      <p className="text-[13px] font-semibold uppercase tracking-wide text-muted [html[lang=ar]_&]:tracking-normal">{lng === "ar" ? t("arabic") : t("english")}</p>
                      <Text name={`name${S}` as FieldName} label={t(`name${S}`)} value={form[`name${S}`]} onChange={(v) => set(`name${S}`, v)} error={errors[`name${S}`]} dir={dir} maxLength={200} />
                      <Text name={`short${S}` as FieldName} label={t(`short${S}`)} value={form[`short${S}`]} onChange={(v) => set(`short${S}`, v)} error={errors[`short${S}`]} dir={dir} maxLength={300} hint={t("shortHint")} />
                      <Text name={`description${S}` as FieldName} label={t(`description${S}`)} value={form[`description${S}`]} onChange={(v) => set(`description${S}`, v)} error={errors[`description${S}`]} dir={dir} maxLength={8000} multiline hint={t("descriptionHint")} />
                    </div>
                  );
                })}
              </div>
            </Card>

            <Card title={t("sectionPrice")} required>
              <div className="grid gap-4 sm:grid-cols-2">
                <Money name="priceMin" label={t("priceMin")} value={form.priceMin} onChange={(v) => set("priceMin", v)} error={errors.priceMin} />
                <Money name="priceMax" label={t("priceMax")} value={form.priceMax} onChange={(v) => set("priceMax", v)} error={errors.priceMax} />
              </div>
              <p className="mt-3 text-[14px] text-muted">{t("priceHint")}</p>
            </Card>

            <Card title={t("sectionClass")}>
              <div className="space-y-6">
                <fieldset id={fid("categoryIds")} tabIndex={-1} aria-describedby={errors.categoryIds ? "err-categoryIds" : undefined} className="outline-none">
                  <legend className="text-[15px] font-semibold">
                    {t("categories")} <RequiredMark label={t("required")} />
                  </legend>
                  <p className="text-[13px] text-muted">{t("categoriesHint")}</p>
                  <div className={cn("mt-3 grid gap-x-6 gap-y-3 rounded-[10px] sm:grid-cols-2", errors.categoryIds && "ring-2 ring-danger-fg ring-offset-4")}>
                    {options.categories.map((c) => (
                      <div key={c.id}>
                        <Check label={ar ? c.nameAr : c.nameEn} checked={form.categoryIds.includes(c.id)} onChange={(on) => set("categoryIds", on ? [...form.categoryIds, c.id] : form.categoryIds.filter((x) => x !== c.id))} strong />
                        {c.children.map((s) => (
                          <Check key={s.id} className="ms-6" label={ar ? s.nameAr : s.nameEn} checked={form.categoryIds.includes(s.id)} onChange={(on) => set("categoryIds", on ? [...form.categoryIds, s.id] : form.categoryIds.filter((x) => x !== s.id))} />
                        ))}
                      </div>
                    ))}
                  </div>
                  {errors.categoryIds && <p id="err-categoryIds" role="alert" className="mt-2 text-[14px] font-medium text-danger-fg">{errors.categoryIds}</p>}
                </fieldset>

                <fieldset>
                  <legend className="text-[15px] font-semibold">{t("bodyParts")}</legend>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {options.bodyParts.map((b) => {
                      const on = form.bodyPartIds.includes(b.id);
                      return (
                        <label key={b.id} className={cn("inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-full border px-3.5 text-[15px] has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-primary", on ? "border-primary bg-primary-tint font-semibold text-primary-deep" : "border-border-input bg-surface")}>
                          <input type="checkbox" className="sr-only" checked={on} onChange={(e) => set("bodyPartIds", e.target.checked ? [...form.bodyPartIds, b.id] : form.bodyPartIds.filter((x) => x !== b.id))} />
                          {on && <CheckCircle2 className="h-4 w-4" aria-hidden="true" />}
                          {ar ? b.nameAr : b.nameEn}
                        </label>
                      );
                    })}
                  </div>
                </fieldset>

                <div className="grid gap-4 sm:grid-cols-2">
                  <Select label={t("brand")} value={form.brandId} onChange={(v) => set("brandId", v)}>
                    <option value="">{t("noBrand")}</option>
                    {options.brands.map((b) => (
                      <option key={b.id} value={b.id}>{b.name}</option>
                    ))}
                  </Select>
                  <Select label={t("availability")} value={form.availability} onChange={(v) => set("availability", v as FormState["availability"])}>
                    {(["available", "on_request", "unavailable"] as const).map((a) => (
                      <option key={a} value={a}>{ta(a)}</option>
                    ))}
                  </Select>
                  <Text name="warrantyMonths" label={t("warranty")} value={form.warrantyMonths} onChange={(v) => set("warrantyMonths", v.replace(/[^\d٠-٩]/g, "").replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660)))} error={errors.warrantyMonths} inputMode="numeric" dir="ltr" maxLength={3} optional />
                  <Text name="modelNumber" label={t("model")} value={form.modelNumber} onChange={(v) => set("modelNumber", v)} dir="ltr" maxLength={80} optional />
                  <Text name="sku" label={t("sku")} value={form.sku} onChange={(v) => set("sku", v)} error={errors.sku} dir="ltr" maxLength={60} optional />
                  <Text name="slug" label={t("slug")} value={form.slug} onChange={(v) => set("slug", v.toLowerCase())} error={errors.slug} dir="ltr" maxLength={90} hint={t("slugHint", { slug: form.slug || "…" })} optional />
                </div>
                <Check label={t("featured")} checked={form.isFeatured} onChange={(on) => set("isFeatured", on)} />
              </div>
            </Card>

            <Card title={t("sectionSpecs")}>
              {form.specs.length === 0 && <p className="text-[15px] text-muted">{t("noSpecs")}</p>}
              <ol className="space-y-3">
                {form.specs.map((s, i) => (
                  <li key={s.key} className="grid gap-2 rounded-[12px] border border-border p-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end sm:border-0 sm:p-0">
                    <div className="grid grid-cols-2 gap-2 sm:contents">
                      <MiniInput label={t("specLabelAr")} value={s.labelAr} dir="rtl" onChange={(v) => set("specs", form.specs.map((x) => (x.key === s.key ? { ...x, labelAr: v } : x)))} />
                      <MiniInput label={t("specValueAr")} value={s.valueAr} dir="rtl" onChange={(v) => set("specs", form.specs.map((x) => (x.key === s.key ? { ...x, valueAr: v } : x)))} />
                    </div>
                    <div className="row-start-2 grid grid-cols-2 gap-2 sm:col-span-2 sm:col-start-1">
                      <MiniInput label={t("specLabelEn")} value={s.labelEn} dir="ltr" onChange={(v) => set("specs", form.specs.map((x) => (x.key === s.key ? { ...x, labelEn: v } : x)))} />
                      <MiniInput label={t("specValueEn")} value={s.valueEn} dir="ltr" onChange={(v) => set("specs", form.specs.map((x) => (x.key === s.key ? { ...x, valueEn: v } : x)))} />
                    </div>
                    <button type="button" onClick={() => set("specs", form.specs.filter((x) => x.key !== s.key))} className="inline-flex h-11 items-center justify-center gap-1.5 rounded-full px-3 text-[14px] font-semibold text-danger-fg hover:bg-danger-bg sm:col-start-3 sm:row-span-2 sm:row-start-1 sm:self-center" aria-label={t("removeSpec", { n: i + 1 })}>
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </li>
                ))}
              </ol>
              <Button type="button" variant="secondary" size="md" className="mt-4" onClick={() => set("specs", [...form.specs, { key: uid(), labelAr: "", labelEn: "", valueAr: "", valueEn: "" }])}>
                <Plus className="h-4 w-4" aria-hidden="true" />
                {t("addSpec")}
              </Button>
            </Card>

            <Card title={t("sectionPrivate")} icon={<Lock className="h-4 w-4" aria-hidden="true" />} note={t("privateHint")} tone="private">
              {form.providers.length === 0 && <p className="text-[15px] text-muted">{t("noProviders")}</p>}
              <ul className="space-y-3">
                {form.providers.map((row) => (
                  <li key={row.key} className="grid items-end gap-2 sm:grid-cols-[2fr_1fr_auto_auto]">
                    <Select label={t("provider")} value={row.providerId} onChange={(v) => set("providers", form.providers.map((x) => (x.key === row.key ? { ...x, providerId: v } : x)))}>
                      <option value="">{t("chooseProvider")}</option>
                      {options.providers.map((p) => (
                        <option key={p.id} value={p.id} disabled={form.providers.some((x) => x.providerId === p.id && x.key !== row.key)}>
                          {p.name}
                        </option>
                      ))}
                    </Select>
                    <MiniInput label={t("cost")} value={row.cost} dir="ltr" inputMode="decimal" onChange={(v) => set("providers", form.providers.map((x) => (x.key === row.key ? { ...x, cost: v } : x)))} tall />
                    <Check className="h-12" label={t("preferred")} checked={row.isPreferred} onChange={(on) => set("providers", form.providers.map((x) => (x.key === row.key ? { ...x, isPreferred: on } : { ...x, isPreferred: on ? false : x.isPreferred })))} />
                    <button type="button" onClick={() => set("providers", form.providers.filter((x) => x.key !== row.key))} className="grid h-12 w-12 place-items-center rounded-full text-danger-fg hover:bg-danger-bg" aria-label={t("removeProvider")}>
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </li>
                ))}
              </ul>
              {options.providers.length > form.providers.length && (
                <Button type="button" variant="secondary" size="md" className="mt-4" onClick={() => set("providers", [...form.providers, { key: uid(), providerId: "", cost: "", isPreferred: form.providers.length === 0 }])}>
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  {t("addProvider")}
                </Button>
              )}
            </Card>
          </fieldset>

          {/* Publish checklist */}
          <aside className="lg:sticky lg:top-[96px] lg:self-start">
            <section aria-labelledby="checklist-title" className="rounded-[14px] border border-border bg-surface p-4">
              <h2 id="checklist-title" className="text-[16px] font-semibold">{t("sectionPublish")}</h2>
              {missing.length === 0 ? (
                <p className="mt-2 flex items-start gap-2 text-[15px] text-success-fg">
                  <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
                  {t("checklistReady")}
                </p>
              ) : (
                <>
                  <p className="mt-2 text-[14px] text-muted">{t("checklistMissing")}</p>
                  <ul className="mt-2 space-y-1">
                    {missing.map((m) => (
                      <li key={m.field}>
                        <button
                          type="button"
                          onClick={() => {
                            const el = document.getElementById(fid(m.field));
                            el?.scrollIntoView({ block: "center", behavior: "smooth" });
                            el?.focus({ preventScroll: true });
                          }}
                          className="flex min-h-9 w-full items-center gap-2 rounded-[8px] px-2 text-start text-[15px] text-ink hover:bg-primary-tint"
                        >
                          <span className="h-2 w-2 shrink-0 rounded-full bg-warning-fg" aria-hidden="true" />
                          {t(`missing.${m.missingKey}`)}
                        </button>
                      </li>
                    ))}
                  </ul>
                </>
              )}
              {payload.priceMin != null && payload.priceMax != null && (
                <p className="mt-3 border-t border-border pt-3 text-[14px] text-muted tabular-nums">
                  {payload.priceMin === payload.priceMax ? `≈ ${formatAmount(payload.priceMin, ar ? "ar" : "en")}` : `${formatAmount(payload.priceMin, ar ? "ar" : "en")} – ${formatAmount(payload.priceMax, ar ? "ar" : "en")}`} {ar ? "ج.م" : "EGP"}
                </p>
              )}
            </section>
          </aside>
        </div>
      </div>

      {/* Mobile action bar */}
      <div className="fixed inset-x-0 bottom-0 z-30 flex gap-2 border-t border-border bg-surface px-3 py-2.5 shadow-[0_-8px_24px_-16px_rgb(0_0_0/0.3)] md:hidden [&>button]:h-11 [&>button]:min-w-0 [&>button]:flex-1 [&>button]:gap-1.5 [&>button]:px-2.5 [&>button]:text-[14px]">{actions}</div>
    </div>
  );
}

/* ---------------------------------------------------------------------------- */

function Card({ title, children, required, icon, note, tone }: { title: string; children: React.ReactNode; required?: boolean; icon?: React.ReactNode; note?: string; tone?: "private" }) {
  const t = useTranslations("admin.editor");
  return (
    <section className={cn("rounded-[14px] border bg-surface p-4 md:p-6", tone === "private" ? "border-dashed border-border-input bg-[repeating-linear-gradient(135deg,#fff_0_12px,#f8fbfa_12px_24px)]" : "border-border")}>
      <h2 className="flex items-center gap-2 text-[18px] font-semibold">
        {icon}
        {title}
        {required && <RequiredMark label={t("required")} />}
      </h2>
      {note && <p className="mt-1 text-[14px] text-muted">{note}</p>}
      <div className="mt-4">{children}</div>
    </section>
  );
}

function RequiredMark({ label }: { label: string }) {
  return (
    <span className="ms-1 align-middle text-[12px] font-semibold" title={label}>
      <span aria-hidden="true" className="text-[16px] text-[#B45309]">*</span>
      <span className="sr-only">{label}</span>
    </span>
  );
}

function Text({
  name, label, value, onChange, error, hint, dir, multiline, maxLength, inputMode, optional,
}: {
  name: FieldName | "modelNumber"; label: string; value: string; onChange: (v: string) => void; error?: string; hint?: string;
  dir?: "rtl" | "ltr"; multiline?: boolean; maxLength?: number; inputMode?: "numeric" | "decimal"; optional?: boolean;
}) {
  const id = fid(name);
  const errId = `${id}-err`;
  const hintId = `${id}-hint`;
  const describedBy = [hint && hintId, error && errId].filter(Boolean).join(" ") || undefined;
  const t = useTranslations("common");
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-[15px] font-semibold">
        {label}
        {optional && <span className="ms-1.5 text-[13px] font-normal text-muted">({t("optional")})</span>}
      </label>
      {multiline ? (
        <textarea id={id} dir={dir} rows={6} value={value} maxLength={maxLength} onChange={(e) => onChange(e.target.value)} aria-invalid={!!error} aria-describedby={describedBy} className={cn(inputClasses, "min-h-36 py-3 leading-relaxed")} />
      ) : (
        <input id={id} dir={dir} value={value} maxLength={maxLength} inputMode={inputMode} onChange={(e) => onChange(e.target.value)} aria-invalid={!!error} aria-describedby={describedBy} className={cn(inputClasses, "h-12")} />
      )}
      {hint && !error && <p id={hintId} className="text-[13px] text-muted">{hint}</p>}
      {error && <p id={errId} role="alert" className="text-[14px] font-medium text-danger-fg">{error}</p>}
    </div>
  );
}

function Money({ name, label, value, onChange, error }: { name: "priceMin" | "priceMax"; label: string; value: string; onChange: (v: string) => void; error?: string }) {
  const id = fid(name);
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-[15px] font-semibold">{label}</label>
      <div className="relative" dir="ltr">
        <span className="pointer-events-none absolute start-3.5 top-1/2 -translate-y-1/2 text-[15px] font-medium text-muted">EGP</span>
        <input
          id={id}
          inputMode="decimal"
          autoComplete="off"
          value={value}
          onChange={(e) => onChange(e.target.value.replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660)).replace(/[^\d.,]/g, ""))}
          aria-invalid={!!error}
          aria-describedby={error ? `${id}-err` : undefined}
          className={cn(inputClasses, "h-12 ps-14 text-[17px] font-semibold tabular-nums")}
        />
      </div>
      {error && <p id={`${id}-err`} role="alert" className="text-[14px] font-medium text-danger-fg">{error}</p>}
    </div>
  );
}

function Select({ label, value, onChange, children }: { label: string; value: string; onChange: (v: string) => void; children: React.ReactNode }) {
  const id = useId();
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-[15px] font-semibold">{label}</label>
      <select id={id} value={value} onChange={(e) => onChange(e.target.value)} className={cn(inputClasses, "h-12 cursor-pointer")}>
        {children}
      </select>
    </div>
  );
}

function MiniInput({ label, value, onChange, dir, inputMode, tall }: { label: string; value: string; onChange: (v: string) => void; dir: "rtl" | "ltr"; inputMode?: "decimal"; tall?: boolean }) {
  const id = useId();
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <label htmlFor={id} className="text-[13px] font-medium text-muted">{label}</label>
      <input id={id} dir={dir} value={value} inputMode={inputMode} maxLength={200} onChange={(e) => onChange(e.target.value)} className={cn(inputClasses, tall ? "h-12" : "h-11")} />
    </div>
  );
}

function Check({ label, checked, onChange, className, strong }: { label: string; checked: boolean; onChange: (on: boolean) => void; className?: string; strong?: boolean }) {
  return (
    <label className={cn("flex min-h-10 cursor-pointer items-center gap-3 text-[15px]", strong && "font-semibold", className)}>
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="h-5 w-5 shrink-0 cursor-pointer rounded accent-[var(--color-primary)]" />
      {label}
    </label>
  );
}

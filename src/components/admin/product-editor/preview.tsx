"use client";
import { useRef, useState } from "react";
import { Eye, Info, ShieldCheck, X } from "lucide-react";
import { useTranslations } from "@/i18n/translate";
import { RichText } from "@/components/shop/rich-text";
import { Button } from "@/components/ui/button";
import { formatPriceRange } from "@/lib/money";
import { cn } from "@/lib/utils";

export interface PreviewData {
  nameAr: string;
  nameEn: string;
  shortAr: string;
  shortEn: string;
  descriptionAr: string;
  descriptionEn: string;
  brand: string | null;
  priceMin: number | null;
  priceMax: number | null;
  warrantyMonths: number | null;
  availability: "available" | "on_request" | "unavailable";
  images: { src: string; altAr: string; altEn: string }[];
  specs: { labelAr: string; labelEn: string; valueAr: string; valueEn: string }[];
}

// Static labels in both languages so the preview shows each language regardless of the admin's UI language.
const L = {
  ar: { estimated: "السعر التقديري", note: "سعر تقديري. نؤكده لك قبل الدفع.", description: "الوصف", specs: "المواصفات", warranty: (m: number) => `ضمان ${m} شهر`, add: "أضف إلى الطلب", noPrice: "بدون سعر", availability: { available: "متوفر", on_request: "حسب الطلب", unavailable: "غير متوفر" } },
  en: { estimated: "Estimated price", note: "Estimated price. We confirm it before you pay.", description: "Description", specs: "Specifications", warranty: (m: number) => `${m}-month warranty`, add: "Add to request", noPrice: "No price", availability: { available: "Available", on_request: "On request", unavailable: "Unavailable" } },
};

export function ProductPreview({ data }: { data: () => PreviewData }) {
  const t = useTranslations("admin.editor");
  const ref = useRef<HTMLDialogElement>(null);
  const [lang, setLang] = useState<"ar" | "en">("ar");
  const [snapshot, setSnapshot] = useState<PreviewData | null>(null);
  const d = snapshot;
  const ar = lang === "ar";
  const l = L[lang];
  const name = d ? (ar ? d.nameAr : d.nameEn) : "";
  const img = d?.images[0];

  return (
    <>
      <Button
        type="button"
        variant="secondary"
        onClick={() => {
          setSnapshot(data());
          ref.current?.showModal();
        }}
      >
        <Eye className="h-4 w-4" aria-hidden="true" />
        {t("preview")}
      </Button>
      <dialog ref={ref} aria-labelledby="preview-title" className="m-auto h-[min(92dvh,900px)] w-[min(96vw,1100px)] max-w-none overflow-hidden rounded-[18px] bg-background p-0 shadow-menu backdrop:bg-ink/50 open:flex open:flex-col">
        <div className="flex flex-wrap items-center gap-3 border-b border-border bg-surface px-4 py-3">
          <h2 id="preview-title" className="me-auto text-[18px] font-semibold">
            {t("previewTitle")}
          </h2>
          <div role="group" aria-label={t("previewTitle")} className="flex rounded-full border border-border p-1">
            {(["ar", "en"] as const).map((x) => (
              <button
                key={x}
                type="button"
                aria-pressed={lang === x}
                onClick={() => setLang(x)}
                className={cn("min-h-9 rounded-full px-4 text-[14px] font-semibold", lang === x ? "bg-primary text-white" : "text-muted hover:text-ink")}
              >
                {x === "ar" ? "العربية" : "English"}
              </button>
            ))}
          </div>
          <button type="button" onClick={() => ref.current?.close()} className="grid h-11 w-11 place-items-center rounded-full hover:bg-neutral-bg" aria-label={t("closePreview")}>
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>
        <p className="bg-info-bg px-4 py-2 text-[14px] text-info-fg">{t("previewNote")}</p>
        {d && (
          <div className="flex-1 overflow-y-auto">
            <article dir={ar ? "rtl" : "ltr"} lang={lang} className={cn("mx-auto grid max-w-[1000px] gap-8 p-5 md:grid-cols-2 md:p-8", ar && "leading-[1.7]")}>
              <div className="plinth relative aspect-square overflow-hidden rounded-[18px] border border-border bg-[#F3F6FA]">
                {img ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={img.src} alt={(ar ? img.altAr : img.altEn) || name} className="h-full w-full object-cover" />
                ) : null}
              </div>
              <div>
                {d.brand && <p className="text-[15px] font-semibold text-primary">{d.brand}</p>}
                <h3 className="mt-1 text-[26px] font-semibold leading-tight text-ink md:text-[30px]">{name || "—"}</h3>
                <p className="mt-2 text-muted">{ar ? d.shortAr : d.shortEn}</p>
                <div className="mt-5 rounded-[14px] border border-border bg-surface p-4">
                  <p className="text-[13px] font-medium text-muted">{l.estimated}</p>
                  <p className="text-[26px] font-semibold text-primary-deep tabular-nums">
                    {d.priceMin != null && d.priceMax != null ? formatPriceRange(d.priceMin, d.priceMax, lang) : l.noPrice}
                  </p>
                  <p className="mt-1 flex items-start gap-2 text-[14px] text-muted">
                    <Info className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                    {l.note}
                  </p>
                  <p className="mt-3 flex flex-wrap gap-2 text-[13px] font-semibold">
                    <span className={cn("rounded-full px-3 py-1", d.availability === "available" ? "bg-success-bg text-success-fg" : d.availability === "on_request" ? "bg-warning-bg text-warning-fg" : "bg-danger-bg text-danger-fg")}>
                      {l.availability[d.availability]}
                    </span>
                    {d.warrantyMonths ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-primary-tint px-3 py-1 text-primary-deep">
                        <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                        {l.warranty(d.warrantyMonths)}
                      </span>
                    ) : null}
                  </p>
                  <span className="mt-4 flex h-12 items-center justify-center rounded-full bg-primary font-semibold text-white">{l.add}</span>
                </div>
                <h4 className="mt-6 text-[17px] font-semibold">{l.description}</h4>
                <RichText className="mt-2 text-ink/90" text={ar ? d.descriptionAr : d.descriptionEn} />
                {d.specs.length > 0 && (
                  <>
                    <h4 className="mt-6 text-[17px] font-semibold">{l.specs}</h4>
                    <dl className="mt-2 grid grid-cols-[2fr_3fr] overflow-hidden rounded-[8px] border border-border text-[15px]">
                      {d.specs.map((s, i) => (
                        <div key={i} className="contents">
                          <dt className={cn("px-3 py-2 text-muted", i % 2 === 0 && "bg-background")}>{ar ? s.labelAr : s.labelEn}</dt>
                          <dd className={cn("px-3 py-2", i % 2 === 0 && "bg-background")}>{ar ? s.valueAr : s.valueEn}</dd>
                        </div>
                      ))}
                    </dl>
                  </>
                )}
              </div>
            </article>
          </div>
        )}
      </dialog>
    </>
  );
}

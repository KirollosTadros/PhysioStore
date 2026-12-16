import type { Metadata } from "next";
import Image from "next/image";
import { CheckCircle2, Plus, Search } from "lucide-react";
import { setRequestLocale } from "next-intl/server";
import { getTranslations } from "@/i18n/translate-server";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { AdminBody, AdminPageHeader, Forbidden } from "@/components/admin/admin-page-header";
import { ProductRowActions } from "@/components/admin/product-row-actions";
import { Badge, PRODUCT_STATUS_TONE } from "@/components/ui/badge";
import { buttonClasses } from "@/components/ui/button";
import { inputClasses } from "@/components/ui/field";
import { requireAdminPage } from "@/lib/server/admin-page";
import { adminListSchema, listAdminProducts, PRODUCT_STATUSES } from "@/lib/server/admin-products";
import { searchParamsToObject } from "@/lib/server/product-query";
import { formatPriceRange } from "@/lib/money";
import { formatDate } from "@/lib/dates";
import { imageUrl } from "@/lib/images";
import { cn } from "@/lib/utils";

export async function generateMetadata({ params }: PageProps<"/[locale]/admin/products">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "admin.products" });
  return { title: t("title") };
}

const NOTICES = ["archived", "restored"] as const;

export default async function AdminProductsPage({ params, searchParams }: PageProps<"/[locale]/admin/products">) {
  const { locale: l } = await params;
  const locale = l as Locale;
  setRequestLocale(locale);
  const ctx = await requireAdminPage(locale, "/admin/products", "admin");
  const [t, ta, tl] = await Promise.all([getTranslations("admin.products"), getTranslations("admin"), getTranslations("listing")]);
  if (ctx.forbidden) return <Forbidden title={ta("forbiddenTitle")} body={ta("forbiddenBody")} />;

  const sp = searchParamsToObject(await searchParams);
  const parsed = adminListSchema.safeParse(sp);
  const input = parsed.success ? parsed.data : {};
  const result = await listAdminProducts(ctx, input);
  const notice = NOTICES.find((n) => n === sp.notice);
  const ar = locale === "ar";

  const tabHref = (status?: string) => {
    const q = new URLSearchParams();
    if (input.q) q.set("q", input.q);
    if (status) q.set("status", status);
    const s = q.toString();
    return `/admin/products${s ? `?${s}` : ""}`;
  };
  const pageHref = (page: number) => {
    const q = new URLSearchParams();
    if (input.q) q.set("q", input.q);
    if (input.status) q.set("status", input.status);
    if (page > 1) q.set("page", String(page));
    const s = q.toString();
    return `/admin/products${s ? `?${s}` : ""}`;
  };

  return (
    <>
      <AdminPageHeader
        title={t("title")}
        actions={
          <Link href="/admin/products/new" className={buttonClasses("primary", "md")}>
            <Plus className="h-4 w-4" aria-hidden="true" />
            {t("add")}
          </Link>
        }
      />
      <AdminBody>
        {notice && (
          <p role="status" className="mb-5 flex items-center gap-2 rounded-[10px] bg-success-bg px-4 py-3 text-[15px] font-medium text-success-fg">
            <CheckCircle2 className="h-5 w-5 shrink-0" aria-hidden="true" />
            {t(notice)}
          </p>
        )}

        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <nav aria-label={t("statusFilter")} className="-mx-1 relative overflow-x-auto px-1">
            <ul className="flex w-max gap-1 rounded-full border border-border bg-surface p-1">
              {[undefined, ...PRODUCT_STATUSES].map((s) => {
                const current = input.status === s;
                return (
                  <li key={s ?? "all"}>
                    <Link
                      href={tabHref(s)}
                      aria-current={current ? "page" : undefined}
                      className={cn(
                        "inline-flex min-h-9 items-center rounded-full px-4 text-[14px] font-semibold transition-colors",
                        current ? "bg-primary text-white" : "text-muted hover:bg-primary-tint hover:text-ink",
                      )}
                    >
                      {s ? t(`status.${s}`) : t("all")}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </nav>
          <form role="search" className="relative w-full md:w-80" action="">
            {input.status && <input type="hidden" name="status" value={input.status} />}
            <label htmlFor="admin-product-q" className="sr-only">
              {t("searchLabel")}
            </label>
            <Search className="pointer-events-none absolute start-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" aria-hidden="true" />
            <input id="admin-product-q" name="q" type="search" defaultValue={input.q ?? ""} placeholder={t("searchPlaceholder")} className={cn(inputClasses, "h-11 ps-10")} />
          </form>
        </div>

        <p className="mt-5 text-[14px] font-medium text-muted">{t("count", { count: result.total })}</p>

        {result.items.length === 0 ? (
          <div className="mt-3 rounded-[14px] border border-dashed border-border-input bg-surface p-10 text-center">
            <p className="text-muted">{input.q || input.status ? t("empty") : t("emptyAll")}</p>
            {!input.q && !input.status && (
              <Link href="/admin/products/new" className={buttonClasses("primary", "md", "mt-4")}>
                <Plus className="h-4 w-4" aria-hidden="true" />
                {t("add")}
              </Link>
            )}
          </div>
        ) : (
          <div className="mt-3 rounded-[14px] border border-border bg-surface">
            <table className="w-full border-collapse text-[15px]">
              <caption className="sr-only">{t("title")}</caption>
              <thead className="max-md:sr-only">
                <tr className="border-b border-border text-start text-[13px] font-semibold text-muted">
                  <th scope="col" className="px-4 py-3 text-start">{t("colProduct")}</th>
                  <th scope="col" className="px-4 py-3 text-start">{t("colPrice")}</th>
                  <th scope="col" className="px-4 py-3 text-start">{t("colStatus")}</th>
                  <th scope="col" className="px-4 py-3 text-start max-lg:hidden">{t("colUpdated")}</th>
                  <th scope="col" className="w-14 px-2 py-3"><span className="sr-only">{t("colActions")}</span></th>
                </tr>
              </thead>
              <tbody>
                {result.items.map((p) => {
                  const name = (ar ? p.nameAr : p.nameEn) || p.nameEn || p.nameAr || t("noName");
                  const other = ar ? p.nameEn : p.nameAr;
                  return (
                    <tr key={p.id} className="border-b border-border last:border-0 max-md:grid max-md:grid-cols-[56px_1fr_auto] max-md:gap-x-3 max-md:px-3 max-md:py-3">
                      <td className="px-4 py-3 max-md:contents">
                        <div className="flex items-center gap-3 max-md:contents">
                          <span className="relative block h-14 w-14 shrink-0 overflow-hidden rounded-[10px] border border-border bg-[#F3F6FA] max-md:row-span-3">
                            <Image src={imageUrl(p.image)} alt="" fill sizes="56px" className="object-cover" unoptimized={!p.image || p.image.endsWith(".svg")} />
                          </span>
                          <span className="min-w-0 max-md:col-start-2">
                            <Link href={`/admin/products/${p.id}`} className="font-semibold text-ink hover:text-primary hover:underline underline-offset-4">
                              {name}
                            </Link>
                            {other && <span className="block truncate text-[13.5px] text-muted" dir={ar ? "ltr" : "rtl"}>{other}</span>}
                            {(p.brand || p.modelNumber) && <span className="block text-[13px] text-muted">{[p.brand, p.modelNumber].filter(Boolean).join(" · ")}</span>}
                          </span>
                        </div>
                      </td>
                      <td className="px-4 py-3 tabular-nums max-md:col-start-2 max-md:p-0 max-md:text-[14px]">
                        {p.priceMin != null && p.priceMax != null ? formatPriceRange(p.priceMin, p.priceMax, locale) : <span className="text-muted">{t("noPrice")}</span>}
                      </td>
                      <td className="px-4 py-3 max-md:col-start-2 max-md:p-0 max-md:pt-1">
                        <Badge tone={PRODUCT_STATUS_TONE[p.status]}>{t(`status.${p.status}`)}</Badge>
                      </td>
                      <td className="px-4 py-3 text-[14px] text-muted max-lg:hidden">{formatDate(p.updatedAt, locale)}</td>
                      <td className="px-2 py-3 max-md:col-start-3 max-md:row-start-1 max-md:p-0">
                        <ProductRowActions id={p.id} name={name} slug={p.slug} status={p.status} />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {result.pages > 1 && (
          <nav className="mt-6 flex items-center justify-center gap-2" aria-label={tl("resultsNav")}>
            {result.page > 1 && <Link className={buttonClasses("secondary", "md")} href={pageHref(result.page - 1)}>{tl("previous")}</Link>}
            <span className="px-3 text-[14px] text-muted tabular-nums">{tl("page", { page: result.page, pages: result.pages })}</span>
            {result.page < result.pages && <Link className={buttonClasses("secondary", "md")} href={pageHref(result.page + 1)}>{tl("next")}</Link>}
          </nav>
        )}
      </AdminBody>
    </>
  );
}

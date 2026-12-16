import type { ReactNode } from "react";
import { ChevronLeft, ChevronRight, SearchX } from "lucide-react";
import { getTranslations } from "@/i18n/translate-server";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { ProductCard } from "@/components/shop/product-card";
import { whatsappHref, WhatsAppIcon } from "@/components/shop/whatsapp";
import { buttonClasses } from "@/components/ui/button";
import { getBodyParts, getBrands, getCategoryTree, listProducts, type Sort } from "@/lib/server/catalog";
import { productQuerySchema, toProductQuery } from "@/lib/server/product-query";
import { formatAmount } from "@/lib/money";
import type { Category } from "@/lib/types";
import { cn } from "@/lib/utils";
import { ClearFilters, FilterChip, FilterPanel, ListingProvider, ResultsRegion, SortSelect, type FilterGroup } from "./listing-client";

export type ListingSearchParams = Record<string, string | string[] | undefined>;

interface Props {
  locale: Locale;
  searchParams: ListingSearchParams;
  /** Base path of this listing (without locale), e.g. "/products" or "/categories/supports". */
  basePath: string;
  /** Category fixed by the URL path (category pages). */
  category?: Category & { parent?: Category };
  header: ReactNode;
}

const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? undefined;

export async function ProductListing({ locale, searchParams, basePath, category, header }: Props) {
  const t = await getTranslations("listing");
  const ar = locale === "ar";
  const nameOf = (x: { nameAr: string; nameEn: string }) => (ar ? x.nameAr : x.nameEn);

  // Invalid values are dropped instead of erroring, so a hand-edited URL still shows products.
  const raw: Record<string, string> = {};
  for (const k of ["q", "category", "bodyPart", "brand", "minPrice", "maxPrice", "sort", "page"]) {
    const v = first(searchParams[k]);
    if (v) raw[k] = v;
  }
  const clean: Record<string, string> = {};
  for (const [k, v] of Object.entries(raw)) {
    const one = productQuerySchema.pick({ [k]: true } as never).safeParse({ [k]: v });
    if (one.success) clean[k] = v;
  }
  const input = productQuerySchema.parse(clean);
  if (category) input.category = category.slug;
  const q = input.q ?? "";

  const [tree, bodyParts, brands] = await Promise.all([getCategoryTree(), getBodyParts(), getBrands()]);
  let result = await listProducts(toProductQuery({ ...input, pageSize: 24 }, locale));
  // A page past the end (old link, edited URL) shows the last page instead of an empty grid.
  if (!result.items.length && result.total > 0 && result.page > result.pages) {
    result = await listProducts(toProductQuery({ ...input, page: result.pages, pageSize: 24 }, locale));
  }
  const sort: Sort = input.sort ?? (q ? "relevance" : "newest");

  // ---- filter groups -------------------------------------------------------
  let categoryGroup: FilterGroup;
  if (category) {
    const top = category.parent ?? category;
    categoryGroup = {
      name: "category",
      legend: t("category"),
      anyLabel: t("allIn", { name: nameOf(top) }),
      anyHref: `/categories/${top.slug}`,
      value: category.parent ? category.slug : "",
      options: top.children.map((c) => ({ value: c.slug, label: nameOf(c), href: `/categories/${c.slug}` })),
    };
  } else {
    categoryGroup = {
      name: "category",
      legend: t("category"),
      anyLabel: t("allCategories"),
      value: input.category ?? "",
      // Subcategories appear only under the selected top-level category, to keep the panel short.
      options: tree.flatMap((c) => {
        const open = input.category === c.slug || c.children.some((s) => s.slug === input.category);
        return [
          { value: c.slug, label: nameOf(c), depth: 0 as const },
          ...(open ? c.children.map((s) => ({ value: s.slug, label: nameOf(s), depth: 1 as const })) : []),
        ];
      }),
    };
  }
  const groups: FilterGroup[] = [
    ...(category && !(category.parent ?? category).children.length ? [] : [categoryGroup]),
    {
      name: "bodyPart",
      legend: t("bodyPart"),
      anyLabel: t("anyBodyPart"),
      value: input.bodyPart ?? "",
      options: bodyParts.map((b) => ({ value: b.slug, label: nameOf(b) })),
    },
    {
      name: "brand",
      legend: t("brand"),
      anyLabel: t("anyBrand"),
      value: input.brand ?? "",
      options: brands.map((b) => ({ value: b.slug, label: b.nameEn })),
    },
  ];

  // ---- active filter chips ---------------------------------------------------
  const allCats = tree.flatMap((c) => [c, ...c.children]);
  const chips: { key: string; label: string; changes: Record<string, null>; pathname?: string }[] = [];
  if (category?.parent) {
    chips.push({ key: "sub", label: nameOf(category), changes: {}, pathname: `/categories/${category.parent.slug}` });
  } else if (!category && input.category) {
    const c = allCats.find((x) => x.slug === input.category);
    if (c) chips.push({ key: "category", label: nameOf(c), changes: { category: null } });
  }
  const bp = bodyParts.find((b) => b.slug === input.bodyPart);
  if (bp) chips.push({ key: "bodyPart", label: nameOf(bp), changes: { bodyPart: null } });
  const br = brands.find((b) => b.slug === input.brand);
  if (br) chips.push({ key: "brand", label: br.nameEn, changes: { brand: null } });
  const lo = input.minPrice != null ? formatAmount(input.minPrice * 100) : null;
  const hi = input.maxPrice != null ? formatAmount(input.maxPrice * 100) : null;
  if (lo || hi) {
    chips.push({
      key: "price",
      label: lo && hi ? t("priceBetween", { min: lo, max: hi }) : lo ? t("priceFrom", { value: lo }) : t("priceTo", { value: hi! }),
      changes: { minPrice: null, maxPrice: null },
    });
  }
  const clearAll: Record<string, null> = { category: null, bodyPart: null, brand: null, minPrice: null, maxPrice: null };
  const clearPath = category?.parent ? `/categories/${category.parent.slug}` : undefined;

  const sortOptions = [
    ...(q ? [{ value: "relevance", label: t("sortRelevance") }] : []),
    { value: "newest", label: t("sortNewest") },
    { value: "price_asc", label: t("sortPriceAsc") },
    { value: "price_desc", label: t("sortPriceDesc") },
    { value: "name", label: t("sortName") },
  ];

  // ---- pagination ------------------------------------------------------------
  const pageHref = (page: number) => {
    const sp = new URLSearchParams();
    for (const [k, v] of Object.entries(clean)) if (k !== "page") sp.set(k, v);
    if (page > 1) sp.set("page", String(page));
    const qs = sp.toString();
    return `${basePath}${qs ? `?${qs}` : ""}`;
  };
  const Prev = ar ? ChevronRight : ChevronLeft;
  const Next = ar ? ChevronLeft : ChevronRight;

  return (
    <ListingProvider>
      {header}
      <div className="container-page grid gap-8 pb-16 pt-6 lg:grid-cols-[248px_1fr] lg:gap-10 lg:pt-8">
        <aside className="max-lg:hidden">
          <FilterPanel groups={groups} minPrice={clean.minPrice ?? ""} maxPrice={clean.maxPrice ?? ""} activeCount={chips.length} />
        </aside>

        <div className="min-w-0">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-[15px] font-medium text-muted" aria-live="polite">
              {t("results", { count: result.total })}
            </p>
            <div className={cn("flex w-full items-center gap-2 sm:w-auto", result.total === 0 && chips.length === 0 && "hidden")}>
              <div className="lg:hidden">
                <FilterPanel groups={groups} minPrice={clean.minPrice ?? ""} maxPrice={clean.maxPrice ?? ""} activeCount={chips.length} />
              </div>
              <SortSelect className="min-w-0 flex-1 sm:flex-none" value={sort} options={sortOptions} label={t("sort")} />
            </div>
          </div>

          {chips.length > 0 && (
            <div className="mt-4 flex flex-wrap items-center gap-2" aria-label={t("activeFilters")} role="group">
              {chips.map((c) => (
                <FilterChip key={c.key} label={c.label} removeLabel={t("removeFilter", { label: c.label })} changes={c.changes} pathname={c.pathname} />
              ))}
              {chips.length > 1 && <ClearFilters label={t("clearFilters")} changes={clearAll} pathname={clearPath} />}
            </div>
          )}

          <ResultsRegion label={t("results", { count: result.total })}>
            {result.items.length > 0 ? (
              <>
                <ul className="mt-5 grid grid-cols-2 gap-3 md:grid-cols-3 md:gap-4 xl:grid-cols-4">
                  {result.items.map((p, i) => (
                    <li key={p.id} className="flex">
                      <ProductCard product={p} locale={locale} priority={i < 2} />
                    </li>
                  ))}
                </ul>
              </>
            ) : (
              <EmptyState locale={locale} q={q} tree={tree} hasFilters={chips.length > 0} />
            )}

            {result.pages > 1 && (
              <nav aria-label={t("resultsNav")} className="mt-10 flex items-center justify-center gap-2">
                <PageLink href={result.page > 1 ? pageHref(result.page - 1) : null} label={t("previous")} icon={<Prev className="h-4 w-4" aria-hidden="true" />} />
                <span className="px-3 text-[15px] tabular-nums text-muted">{t("page", { page: result.page, pages: result.pages })}</span>
                <PageLink href={result.page < result.pages ? pageHref(result.page + 1) : null} label={t("next")} icon={<Next className="h-4 w-4" aria-hidden="true" />} iconAfter />
              </nav>
            )}
          </ResultsRegion>
        </div>
      </div>
    </ListingProvider>
  );
}

function PageLink({ href, label, icon, iconAfter }: { href: string | null; label: string; icon: ReactNode; iconAfter?: boolean }) {
  const cls = "inline-flex h-11 items-center gap-1.5 rounded-full border px-4 text-[15px] font-semibold";
  if (!href) {
    return (
      <span className={cn(cls, "border-border text-muted/60")} aria-disabled="true">
        {!iconAfter && icon}
        {label}
        {iconAfter && icon}
      </span>
    );
  }
  return (
    <Link href={href} className={cn(cls, "border-border-input bg-surface text-ink hover:border-primary hover:text-primary")}>
      {!iconAfter && icon}
      {label}
      {iconAfter && icon}
    </Link>
  );
}

/** SRC-5: with no results, show categories and a WhatsApp button. */
async function EmptyState({ locale, q, tree, hasFilters }: { locale: Locale; q: string; tree: Category[]; hasFilters: boolean }) {
  const t = await getTranslations("listing");
  const tc = await getTranslations("common");
  const ar = locale === "ar";
  const message = q ? (ar ? `مرحبًا، أبحث عن: ${q}` : `Hello, I'm looking for: ${q}`) : undefined;
  return (
    <div className="mt-6 rounded-[18px] border border-border bg-surface p-6 md:p-10">
      <div className="mx-auto max-w-xl text-center">
        <span className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-primary-tint text-primary">
          <SearchX className="h-7 w-7" aria-hidden="true" />
        </span>
        <h2 className="mt-4 text-[22px] font-semibold text-ink">{t("noResultsTitle")}</h2>
        <p className="mt-2 text-muted">{t("noResultsBody")}</p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <a href={whatsappHref(message)} target="_blank" rel="noopener noreferrer" className={buttonClasses("primary", "lg")}>
            <WhatsAppIcon />
            {tc("whatsapp")}
          </a>
          {hasFilters && (
            <Link href="/products" className={buttonClasses("secondary", "lg")}>
              {tc("allProducts")}
            </Link>
          )}
        </div>
      </div>
      <div className="mt-10 border-t border-border pt-6">
        <h3 className="text-[17px] font-semibold text-ink">{t("browseCategories")}</h3>
        <ul className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3">
          {tree.map((c) => (
            <li key={c.id}>
              <Link href={`/categories/${c.slug}`} className="flex min-h-12 items-center rounded-[10px] border border-border px-3 text-[15px] font-medium text-ink hover:border-primary hover:text-primary">
                {ar ? c.nameAr : c.nameEn}
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

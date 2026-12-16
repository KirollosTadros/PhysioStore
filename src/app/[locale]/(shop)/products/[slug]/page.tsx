import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ChevronLeft, ChevronRight, Info, ShieldCheck, Truck, Banknote } from "lucide-react";
import { setRequestLocale } from "next-intl/server";
import { getTranslations } from "@/i18n/translate-server";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { Gallery } from "@/components/shop/gallery";
import { ProductPurchasePanel } from "@/components/shop/add-to-request";
import { ProductCard } from "@/components/shop/product-card";
import { PriceRange } from "@/components/shop/price";
import { RichText } from "@/components/shop/rich-text";
import { whatsappHref, WhatsAppIcon } from "@/components/shop/whatsapp";
import { getCategoryTree, getProductBySlug, getSimilarProducts } from "@/lib/server/catalog";
import { formatPriceRange } from "@/lib/money";
import { imageUrl } from "@/lib/images";
import { publicEnv } from "@/lib/env";
import { cn } from "@/lib/utils";

export async function generateMetadata({ params }: PageProps<"/[locale]/products/[slug]">): Promise<Metadata> {
  const { locale, slug } = await params;
  const product = await getProductBySlug(slug);
  if (!product) return {};
  const name = locale === "ar" ? product.nameAr : product.nameEn;
  return {
    title: name,
    description: locale === "ar" ? product.shortAr : product.shortEn,
    alternates: {
      canonical: `/${locale}/products/${slug}`,
      languages: { ar: `/ar/products/${slug}`, en: `/en/products/${slug}` },
    },
    openGraph: { title: name, images: product.image ? [imageUrl(product.image.path)] : [] },
  };
}

export default async function ProductPage({ params }: PageProps<"/[locale]/products/[slug]">) {
  const { locale: l, slug } = await params;
  const locale = l as Locale;
  setRequestLocale(locale);
  const product = await getProductBySlug(slug);
  if (!product) notFound();
  const [t, tc, tp, ta, similar, tree] = await Promise.all([
    getTranslations("product"),
    getTranslations("common"),
    getTranslations("price"),
    getTranslations("availability"),
    getSimilarProducts(product),
    getCategoryTree(),
  ]);
  const ar = locale === "ar";
  const name = ar ? product.nameAr : product.nameEn;
  const Sep = ar ? ChevronLeft : ChevronRight;
  const leaf = product.categories[0];
  const top = leaf ? tree.find((c) => c.slug === (leaf.parentSlug ?? leaf.slug)) : undefined;
  const priceLabel = formatPriceRange(product.priceMin, product.priceMax, locale);
  const unavailable = product.availability === "unavailable";

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Product",
    name,
    description: ar ? product.shortAr : product.shortEn,
    sku: product.sku ?? undefined,
    mpn: product.modelNumber ?? undefined,
    brand: product.brand ? { "@type": "Brand", name: product.brand.name } : undefined,
    image: product.images.map((i) => new URL(imageUrl(i.path), publicEnv.siteUrl).toString()),
    offers: {
      "@type": "AggregateOffer",
      priceCurrency: "EGP",
      lowPrice: (product.priceMin / 100).toFixed(2),
      highPrice: (product.priceMax / 100).toFixed(2),
      availability: unavailable ? "https://schema.org/OutOfStock" : "https://schema.org/InStock",
    },
  };

  return (
    <div className="pb-24 md:pb-0">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      <div className="container-page pt-4 md:pt-6">
        <nav aria-label={t("breadcrumb")}>
          <ol className="flex flex-wrap items-center gap-1 text-[14px] text-muted">
            <li><Link href="/" className="inline-flex min-h-8 items-center hover:text-primary">{tc("home")}</Link></li>
            {top && (
              <>
                <li aria-hidden="true"><Sep className="h-3.5 w-3.5" /></li>
                <li><Link href={`/categories/${top.slug}`} className="inline-flex min-h-8 items-center hover:text-primary">{ar ? top.nameAr : top.nameEn}</Link></li>
              </>
            )}
            <li aria-hidden="true"><Sep className="h-3.5 w-3.5" /></li>
            <li aria-current="page" className="line-clamp-1 max-w-[60vw] font-medium text-ink md:max-w-none">{name}</li>
          </ol>
        </nav>
      </div>

      <div className="container-page mt-4 grid gap-8 md:mt-6 md:grid-cols-[1fr_1fr] lg:grid-cols-[1.08fr_1fr] lg:gap-14">
        <div className="md:sticky md:top-[140px] md:self-start">
          <Gallery images={product.images.map((i) => ({ path: i.path, alt: (ar ? i.altAr : i.altEn) || name }))} name={name} />
        </div>

        <div>
          {product.brand && (
            <Link href={`/products?brand=${product.brand.slug}`} className="text-[15px] font-semibold text-primary hover:underline underline-offset-4">
              {product.brand.name}
            </Link>
          )}
          <h1 className="mt-1.5 text-[26px] font-semibold leading-tight text-ink md:text-[32px] lg:text-[36px] [html[lang=en]_&]:tracking-[-0.015em]">{name}</h1>
          <p className="mt-3 text-[16px] text-muted md:text-[17px]">{ar ? product.shortAr : product.shortEn}</p>

          <div className="mt-6 rounded-[14px] border border-border bg-surface p-4 md:p-5">
            <p className="text-[13px] font-medium text-muted">{tp("estimated")}</p>
            <PriceRange min={product.priceMin} max={product.priceMax} locale={locale} className="mt-0.5 block text-[26px] leading-tight text-primary-deep md:text-[30px]" />
            <p className="mt-2 flex items-start gap-2 text-[14px] text-muted">
              <Info className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
              {tp("note")}
            </p>
            <ul className="mt-4 flex flex-wrap gap-2 text-[13px] font-semibold">
              <li
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-full px-3 py-1",
                  product.availability === "available" && "bg-success-bg text-success-fg",
                  product.availability === "on_request" && "bg-warning-bg text-warning-fg",
                  unavailable && "bg-danger-bg text-danger-fg",
                )}
              >
                <span className="h-1.5 w-1.5 rounded-full bg-current" aria-hidden="true" />
                {ta(product.availability)}
              </li>
              {product.warrantyMonths != null && product.warrantyMonths > 0 && (
                <li className="inline-flex items-center gap-1.5 rounded-full bg-primary-tint px-3 py-1 text-primary-deep">
                  <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                  {t("warranty", { months: product.warrantyMonths })}
                </li>
              )}
              {product.modelNumber && (
                <li className="inline-flex items-center rounded-full bg-neutral-bg px-3 py-1 text-neutral-fg">
                  {t("model")}: <span className="ms-1 ltr-nums">{product.modelNumber}</span>
                </li>
              )}
            </ul>
            {product.availability === "on_request" && <p className="mt-3 text-[14px] text-muted">{t("professionalNote")}</p>}
            {unavailable && <p className="mt-3 text-[14px] text-danger-fg">{t("unavailableNote")}</p>}

            <div className="mt-5 border-t border-border pt-5">
              <ProductPurchasePanel productId={product.id} slug={product.slug} disabled={unavailable} priceLabel={priceLabel} />
            </div>
            <a
              href={whatsappHref(`${name} (${product.sku ?? product.slug})`)}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-3 flex min-h-11 items-center justify-center gap-2 rounded-[8px] text-[15px] font-semibold text-primary hover:bg-primary-tint"
            >
              <WhatsAppIcon />
              {tc("whatsapp")}
            </a>
          </div>

          <ul className="mt-5 grid gap-3 text-[14px] text-ink sm:grid-cols-3">
            {[
              { icon: ShieldCheck, text: t("trustConfirmed") },
              { icon: Truck, text: t("trustDelivery") },
              { icon: Banknote, text: t("trustCash") },
            ].map(({ icon: Icon, text }) => (
              <li key={text} className="flex items-center gap-2">
                <Icon className="h-[18px] w-[18px] shrink-0 text-primary" aria-hidden="true" />
                {text}
              </li>
            ))}
          </ul>

          <div className="mt-8 divide-y divide-border border-y border-border">
            <Section title={t("description")} open>
              <RichText className="text-[16px] text-ink/90" text={ar ? product.descriptionAr : product.descriptionEn} />
            </Section>
            {product.specs.length > 0 && (
              <Section title={t("specifications")} open>
                <dl className="grid grid-cols-[minmax(0,2fr)_minmax(0,3fr)] overflow-hidden rounded-[8px] border border-border text-[15px]">
                  {product.specs.map((s, i) => (
                    <div key={i} className="contents">
                      <dt className={cn("px-3 py-2.5 font-medium text-muted", i % 2 === 0 && "bg-background")}>{ar ? s.labelAr : s.labelEn}</dt>
                      <dd className={cn("px-3 py-2.5 text-ink", i % 2 === 0 && "bg-background")}>{ar ? s.valueAr : s.valueEn}</dd>
                    </div>
                  ))}
                </dl>
              </Section>
            )}
            <Section title={t("deliveryReturns")}>
              <p className="text-[16px] text-ink/90">{t("deliveryReturnsBody")}</p>
            </Section>
          </div>
        </div>
      </div>

      {similar.length > 0 && (
        <section className="container-page py-14 md:py-20" aria-labelledby="similar-title">
          <h2 id="similar-title" className="text-section-heading">{t("similar")}</h2>
          <ul className="mt-6 grid grid-cols-2 gap-3 md:grid-cols-3 md:gap-4 lg:grid-cols-4">
            {similar.map((p, i) => (
              <li key={p.id} className={i === 3 ? "flex md:max-lg:hidden" : "flex"}>
                <ProductCard product={p} locale={locale} />
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

function Section({ title, open, children }: { title: string; open?: boolean; children: React.ReactNode }) {
  return (
    <details open={open} className="group py-1">
      <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 text-[17px] font-semibold text-ink [&::-webkit-details-marker]:hidden">
        {title}
        <ChevronRight aria-hidden="true" className="h-5 w-5 text-muted transition-transform duration-200 group-open:rotate-90 rtl:rotate-180 rtl:group-open:rotate-90" />
      </summary>
      <div className="pb-5">{children}</div>
    </details>
  );
}

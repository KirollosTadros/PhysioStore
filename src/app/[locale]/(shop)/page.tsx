import Image from "next/image";
import { ArrowLeft, ArrowRight, BadgeCheck, Banknote, Clock3, ShieldCheck } from "lucide-react";
import { setRequestLocale } from "next-intl/server";
import { getTranslations } from "@/i18n/translate-server";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { buttonClasses } from "@/components/ui/button";
import { ProductCard } from "@/components/shop/product-card";
import { BodyPartIcon } from "@/components/shop/body-part-icon";
import { RangeBar } from "@/components/shop/price";
import { whatsappHref, WhatsAppIcon } from "@/components/shop/whatsapp";
import { getBodyParts, getCategoryCounts, getCategoryTree, getFeaturedProducts, getProductBySlug } from "@/lib/server/catalog";
import { formatPrice, formatPriceRange } from "@/lib/money";
import { imageUrl } from "@/lib/images";
import { formatNumber } from "@/lib/digits";

export default async function HomePage({ params }: PageProps<"/[locale]">) {
  const { locale: l } = await params;
  const locale = l as Locale;
  setRequestLocale(locale);
  const t = await getTranslations("home");
  const tc = await getTranslations("common");
  const tq = await getTranslations("quote");
  const [bodyParts, categories, counts, featured, hero] = await Promise.all([
    getBodyParts(),
    getCategoryTree(),
    getCategoryCounts(),
    getFeaturedProducts(8),
    getProductBySlug("medora-sonic-3-ultrasound"),
  ]);
  const heroProduct = hero ?? null;
  const Arrow = locale === "ar" ? ArrowLeft : ArrowRight;
  const name = (x: { nameAr: string; nameEn: string }) => (locale === "ar" ? x.nameAr : x.nameEn);
  // Illustrative confirmed price on the hero chip: inside the range.
  const demoConfirmed = heroProduct ? Math.round((heroProduct.priceMin * 0.62 + heroProduct.priceMax * 0.38) / 10000) * 10000 : 0;

  return (
    <>
      {/* Hero */}
      <section className="relative overflow-hidden border-b border-border bg-surface">
        <div aria-hidden="true" className="bg-clinical-grid absolute inset-0 [mask-image:radial-gradient(70%_80%_at_75%_40%,black,transparent)]" />
        <div className="container-page relative grid items-center gap-10 py-10 md:py-14 lg:grid-cols-[1.05fr_1fr] lg:gap-14 lg:py-20">
          <div>
            <p className="eyebrow flex items-center gap-2">
              <span className="h-2 w-2 rounded-full bg-primary" aria-hidden="true" />
              {t("eyebrow")}
            </p>
            <h1 className="text-page-heading mt-4 max-w-[16ch] text-ink lg:text-[52px]">{t("title")}</h1>
            <p className="mt-5 max-w-[38ch] text-[17px] text-muted lg:text-[19px]">{t("subtitle")}</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href="/products" className={buttonClasses("primary", "lg")}>
                {t("browse")}
                <Arrow className="h-5 w-5" aria-hidden="true" />
              </Link>
              <a href={whatsappHref()} target="_blank" rel="noopener noreferrer" className={buttonClasses("secondary", "lg")}>
                <WhatsAppIcon />
                {tc("whatsapp")}
              </a>
            </div>
            <ul className="mt-9 grid gap-3 text-[15px] text-ink sm:grid-cols-3 sm:gap-4">
              {[
                { icon: ShieldCheck, text: t("trust1") },
                { icon: Clock3, text: t("trust2") },
                { icon: Banknote, text: t("trust3") },
              ].map(({ icon: Icon, text }) => (
                <li key={text} className="flex items-center gap-2.5">
                  <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-primary-tint text-primary">
                    <Icon className="h-[18px] w-[18px]" aria-hidden="true" />
                  </span>
                  <span className="font-medium leading-snug">{text}</span>
                </li>
              ))}
            </ul>
          </div>

          {heroProduct && (
            <div className="relative mx-auto w-full max-w-[460px] md:max-w-[520px] lg:max-w-none">
              <Link href={`/products/${heroProduct.slug}`} className="plinth relative block aspect-[5/4] overflow-hidden rounded-[22px] border border-border">
                <Image
                  src={imageUrl(heroProduct.image?.path)}
                  alt={name(heroProduct)}
                  fill
                  preload
                  sizes="(min-width: 1024px) 560px, 100vw"
                  className="object-cover"
                  unoptimized
                />
                <span className="absolute start-4 top-4 rounded-full border border-border bg-surface/90 px-3 py-1.5 text-[13px] font-medium text-muted backdrop-blur">
                  {t("heroCaption")}
                </span>
              </Link>
              {/* The business model at a glance: estimate band, then the confirmed price. */}
              <div className="relative -mt-14 ms-4 w-[calc(100%-2rem)] max-w-[340px] rounded-[14px] border border-border bg-surface p-4 shadow-[0_18px_40px_-24px_rgb(18_48_46/0.45)] sm:ms-8 lg:absolute lg:-bottom-6 lg:start-[-28px] lg:mt-0 lg:ms-0">
                <div className="flex items-baseline justify-between gap-3 text-[13px] text-muted">
                  <span>{tq("estimateLabel")}</span>
                  <span className="font-semibold tabular-nums text-ink">{formatPriceRange(heroProduct.priceMin, heroProduct.priceMax, locale)}</span>
                </div>
                <RangeBar min={heroProduct.priceMin} max={heroProduct.priceMax} confirmed={demoConfirmed} className="mt-3" />
                <div className="mt-3 flex items-center justify-between gap-3">
                  <span className="flex items-center gap-1.5 text-[13px] font-semibold text-success-fg">
                    <BadgeCheck className="h-4 w-4" aria-hidden="true" />
                    {tq("confirmedLabel")}
                  </span>
                  <span className="text-[17px] font-semibold tabular-nums text-ink">{formatPrice(demoConfirmed, locale)}</span>
                </div>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Shop by body part */}
      <section className="container-page py-12 md:py-16" aria-labelledby="body-parts-title">
        <div className="max-w-2xl">
          <h2 id="body-parts-title" className="text-section-heading">{t("bodyPartsTitle")}</h2>
          <p className="mt-2 text-muted">{t("bodyPartsLead")}</p>
        </div>
        <ul className="mt-7 grid grid-cols-3 gap-3 md:grid-cols-6 md:gap-4">
          {bodyParts.map((b) => (
            <li key={b.id}>
              <Link
                href={`/products?bodyPart=${b.slug}`}
                className="group flex h-full flex-col items-center gap-3 rounded-[14px] border border-border bg-surface px-2 py-5 text-center transition-colors hover:border-primary/50 hover:bg-primary-tint/40"
              >
                <span className="grid h-14 w-14 place-items-center rounded-full bg-primary-tint text-primary transition-colors group-hover:bg-primary group-hover:text-white">
                  <BodyPartIcon slug={b.slug} className="h-9 w-9" />
                </span>
                <span className="text-[14px] font-semibold leading-tight text-ink md:text-[15px]">{name(b)}</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      {/* Categories */}
      <section className="container-page pb-12 md:pb-16" aria-labelledby="categories-title">
        <div className="flex items-end justify-between gap-4">
          <h2 id="categories-title" className="text-section-heading">{t("categoriesTitle")}</h2>
          <Link href="/products" className="inline-flex min-h-11 items-center gap-1 font-semibold text-primary hover:underline underline-offset-4">
            {tc("allProducts")}
            <Arrow className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>
        <ul className="mt-7 grid grid-cols-2 gap-3 md:gap-4 lg:grid-cols-3">
          {categories.map((c) => (
            <li key={c.id}>
              <Link
                href={`/categories/${c.slug}`}
                className="group flex h-full flex-col overflow-hidden rounded-[14px] border border-border bg-surface transition-colors hover:border-primary/50 sm:flex-row sm:items-center"
              >
                <span className="relative block aspect-[4/3] w-full shrink-0 bg-[#F3F6FA] sm:aspect-square sm:w-32 lg:w-36">
                  <Image src={imageUrl(c.imagePath)} alt="" fill sizes="160px" className="object-cover transition-transform duration-200 group-hover:scale-[1.04]" unoptimized />
                </span>
                <span className="flex flex-1 flex-col gap-1 p-3 sm:p-4">
                  <span className="text-card-title text-ink group-hover:text-primary">{name(c)}</span>
                  <span className="text-[14px] text-muted">{t("productsCount", { count: counts[c.slug] ?? 0 })}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      {/* Featured */}
      <section className="container-page pb-14 md:pb-20" aria-labelledby="featured-title">
        <div className="flex items-end justify-between gap-4">
          <h2 id="featured-title" className="text-section-heading">{t("featuredTitle")}</h2>
          <Link href="/products" className="inline-flex min-h-11 items-center gap-1 font-semibold text-primary hover:underline underline-offset-4">
            {tc("seeAll")}
            <Arrow className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>
        <ul className="mt-7 grid grid-cols-2 gap-3 md:grid-cols-3 md:gap-4 lg:grid-cols-4">
          {featured.map((p, i) => (
            <li key={p.id} className={i >= 6 ? "flex md:max-lg:hidden" : "flex"}>
              <ProductCard product={p} locale={locale} priority={i < 2} />
            </li>
          ))}
        </ul>
      </section>

      {/* How ordering works */}
      <section className="bg-primary-deep text-white" aria-labelledby="how-title">
        <div className="container-page py-14 md:py-20">
          <div className="grid gap-10 lg:grid-cols-[0.9fr_1.6fr] lg:gap-16">
            <div>
              <h2 id="how-title" className="text-section-heading">{t("howTitle")}</h2>
              <p className="mt-3 max-w-[40ch] text-[17px] text-white/85">{t("howLead")}</p>
              <Link href="/how-ordering-works" className={buttonClasses("inverted", "md", "mt-7")}>
                {t("howTitle")}
                <Arrow className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>
            <ol className="relative grid gap-8 md:grid-cols-3 md:gap-6">
              <span aria-hidden="true" className="absolute top-6 hidden h-px bg-white/25 md:block" style={{ insetInlineStart: 24, insetInlineEnd: "calc((100% - 48px) / 3 - 24px)" }} />
              {[1, 2, 3].map((n) => (
                <li key={n} className="relative">
                  <span className="relative grid h-12 w-12 place-items-center rounded-full border border-white/30 bg-primary-deep text-[18px] font-semibold tabular-nums">
                    {formatNumber(n, locale)}
                  </span>
                  <h3 className="mt-4 text-[18px] font-semibold">{t(`step${n}Title` as "step1Title")}</h3>
                  <p className="mt-2 text-[15px] text-white/85">{t(`step${n}Body` as "step1Body")}</p>
                </li>
              ))}
            </ol>
          </div>
        </div>
      </section>

      {/* Clinic CTA */}
      <section className="container-page py-14 md:py-20">
        <div className="flex flex-col items-start justify-between gap-6 rounded-[14px] border border-primary/20 bg-primary-tint px-6 py-8 md:flex-row md:items-center md:px-10">
          <div className="max-w-xl">
            <h2 className="text-[22px] font-semibold text-ink md:text-[26px]">{t("clinicTitle")}</h2>
            <p className="mt-2 text-ink/80">{t("clinicBody")}</p>
          </div>
          <a href={whatsappHref()} target="_blank" rel="noopener noreferrer" className={buttonClasses("primary", "lg")}>
            <WhatsAppIcon />
            {tc("whatsapp")}
          </a>
        </div>
      </section>
    </>
  );
}

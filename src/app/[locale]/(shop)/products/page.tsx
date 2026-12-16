import type { Metadata } from "next";
import { setRequestLocale } from "next-intl/server";
import { getTranslations } from "@/i18n/translate-server";
import type { Locale } from "@/i18n/routing";
import { ListingHeader } from "@/components/shop/listing/listing-header";
import { ProductListing } from "@/components/shop/listing/product-listing";

export async function generateMetadata({ params }: PageProps<"/[locale]/products">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "listing" });
  return {
    title: t("title"),
    alternates: { canonical: `/${locale}/products`, languages: { ar: "/ar/products", en: "/en/products" } },
  };
}

export default async function ProductsPage({ params, searchParams }: PageProps<"/[locale]/products">) {
  const { locale: l } = await params;
  const locale = l as Locale;
  setRequestLocale(locale);
  const [t, tc, tp] = await Promise.all([getTranslations("listing"), getTranslations("common"), getTranslations("product")]);
  return (
    <ProductListing
      locale={locale}
      searchParams={await searchParams}
      basePath="/products"
      header={
        <ListingHeader
          rtl={locale === "ar"}
          label={tp("breadcrumb")}
          crumbs={[{ href: "/", label: tc("home") }, { label: t("title") }]}
          title={t("title")}
          intro={t("priceNote")}
        />
      }
    />
  );
}

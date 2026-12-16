import type { Metadata } from "next";
import { setRequestLocale } from "next-intl/server";
import { getTranslations } from "@/i18n/translate-server";
import type { Locale } from "@/i18n/routing";
import { SearchBox } from "@/components/layout/search-box";
import { ListingHeader } from "@/components/shop/listing/listing-header";
import { ProductListing } from "@/components/shop/listing/product-listing";

export async function generateMetadata({ params, searchParams }: PageProps<"/[locale]/search">): Promise<Metadata> {
  const { locale } = await params;
  const q = (await searchParams).q;
  const t = await getTranslations({ locale, namespace: "listing" });
  const term = (Array.isArray(q) ? q[0] : q)?.trim();
  // Search results are not indexed.
  return { title: term ? t("searchTitle", { q: term }) : t("searchTitlePlain"), robots: { index: false, follow: true } };
}

export default async function SearchPage({ params, searchParams }: PageProps<"/[locale]/search">) {
  const { locale: l } = await params;
  const locale = l as Locale;
  setRequestLocale(locale);
  const sp = await searchParams;
  const q = (Array.isArray(sp.q) ? sp.q[0] : sp.q)?.trim().slice(0, 100) ?? "";
  const [t, tc, tp] = await Promise.all([getTranslations("listing"), getTranslations("common"), getTranslations("product")]);
  return (
    <ProductListing
      locale={locale}
      searchParams={sp}
      basePath="/search"
      header={
        <ListingHeader
          rtl={locale === "ar"}
          label={tp("breadcrumb")}
          crumbs={[{ href: "/", label: tc("home") }, { label: t("searchTitlePlain") }]}
          title={q ? <>{t("searchTitle", { q })}</> : t("searchTitlePlain")}
          intro={q ? undefined : t("searchEmptyHint")}
        >
          <SearchBox key={q} defaultValue={q} className="mt-5 max-w-xl md:hidden" id="search-page-box" />
        </ListingHeader>
      }
    />
  );
}

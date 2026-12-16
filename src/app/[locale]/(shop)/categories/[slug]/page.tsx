import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { setRequestLocale } from "next-intl/server";
import { getTranslations } from "@/i18n/translate-server";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { ListingHeader, type Crumb } from "@/components/shop/listing/listing-header";
import { ProductListing } from "@/components/shop/listing/product-listing";
import { getCategoryTree } from "@/lib/server/catalog";
import type { Category } from "@/lib/types";
import { cn } from "@/lib/utils";

async function findCategory(slug: string): Promise<(Category & { parent?: Category }) | null> {
  const tree = await getCategoryTree();
  for (const top of tree) {
    if (top.slug === slug) return top;
    const child = top.children.find((c) => c.slug === slug);
    if (child) return { ...child, parent: top };
  }
  return null;
}

export async function generateMetadata({ params }: PageProps<"/[locale]/categories/[slug]">): Promise<Metadata> {
  const { locale, slug } = await params;
  const c = await findCategory(slug);
  if (!c) return {};
  const t = await getTranslations({ locale, namespace: "listing" });
  const name = locale === "ar" ? c.nameAr : c.nameEn;
  return {
    title: name,
    description: (locale === "ar" ? c.descriptionAr : c.descriptionEn) ?? t("categoryMeta", { name }),
    alternates: { canonical: `/${locale}/categories/${slug}`, languages: { ar: `/ar/categories/${slug}`, en: `/en/categories/${slug}` } },
  };
}

export default async function CategoryPage({ params, searchParams }: PageProps<"/[locale]/categories/[slug]">) {
  const { locale: l, slug } = await params;
  const locale = l as Locale;
  setRequestLocale(locale);
  const category = await findCategory(slug);
  if (!category) notFound();
  const [tc, tp, t] = await Promise.all([getTranslations("common"), getTranslations("product"), getTranslations("listing")]);
  const ar = locale === "ar";
  const nameOf = (x: Category) => (ar ? x.nameAr : x.nameEn);
  const top = category.parent ?? category;
  const crumbs: Crumb[] = [{ href: "/", label: tc("home") }, { href: "/products", label: tc("allProducts") }];
  if (category.parent) crumbs.push({ href: `/categories/${category.parent.slug}`, label: nameOf(category.parent) });
  crumbs.push({ label: nameOf(category) });

  return (
    <ProductListing
      locale={locale}
      searchParams={await searchParams}
      basePath={`/categories/${slug}`}
      category={category}
      header={
        <ListingHeader rtl={ar} label={tp("breadcrumb")} crumbs={crumbs} title={nameOf(category)} intro={(ar ? category.descriptionAr : category.descriptionEn) ?? undefined}>
          {top.children.length > 0 && (
            <nav aria-label={t("subcategories", { name: nameOf(top) })} className="-mx-4 mt-5 relative overflow-x-auto px-4 md:mx-0 md:px-0">
              <ul className="flex w-max gap-2 md:w-auto md:flex-wrap">
                {[top, ...top.children].map((c) => {
                  const current = c.slug === category.slug;
                  return (
                    <li key={c.id}>
                      <Link
                        href={`/categories/${c.slug}`}
                        aria-current={current ? "page" : undefined}
                        className={cn(
                          "inline-flex min-h-10 items-center whitespace-nowrap rounded-full border px-4 text-[15px] font-medium transition-colors",
                          current ? "border-primary bg-primary text-white" : "border-border-input bg-surface text-ink hover:border-primary hover:text-primary",
                        )}
                      >
                        {c.slug === top.slug ? t("allIn", { name: nameOf(top) }) : nameOf(c)}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </nav>
          )}
        </ListingHeader>
      }
    />
  );
}

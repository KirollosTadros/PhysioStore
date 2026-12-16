import type { Metadata } from "next";
import { setRequestLocale } from "next-intl/server";
import { getTranslations } from "@/i18n/translate-server";
import { Forbidden } from "@/components/admin/admin-page-header";
import { ProductEditor } from "@/components/admin/product-editor/editor";
import { requireAdminPage } from "@/lib/server/admin-page";
import { getEditorOptions } from "@/lib/server/admin-products";

export async function generateMetadata({ params }: PageProps<"/[locale]/admin/products/new">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "admin.editor" });
  return { title: t("newTitle") };
}

export default async function NewProductPage({ params }: PageProps<"/[locale]/admin/products/new">) {
  const { locale } = await params;
  setRequestLocale(locale);
  const ctx = await requireAdminPage(locale, "/admin/products/new", "admin");
  if (ctx.forbidden) {
    const t = await getTranslations("admin");
    return <Forbidden title={t("forbiddenTitle")} body={t("forbiddenBody")} />;
  }
  return <ProductEditor product={null} options={await getEditorOptions(ctx)} />;
}

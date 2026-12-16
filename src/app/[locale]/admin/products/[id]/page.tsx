import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { setRequestLocale } from "next-intl/server";
import { getTranslations } from "@/i18n/translate-server";
import { Forbidden } from "@/components/admin/admin-page-header";
import { ProductEditor } from "@/components/admin/product-editor/editor";
import { requireAdminPage } from "@/lib/server/admin-page";
import { getAdminProduct, getEditorOptions } from "@/lib/server/admin-products";
import { ApiError } from "@/lib/server/errors";

export async function generateMetadata({ params }: PageProps<"/[locale]/admin/products/[id]">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "admin.editor" });
  return { title: t("editTitle") };
}

export default async function EditProductPage({ params, searchParams }: PageProps<"/[locale]/admin/products/[id]">) {
  const { locale, id } = await params;
  setRequestLocale(locale);
  const ctx = await requireAdminPage(locale, `/admin/products/${id}`, "admin");
  if (ctx.forbidden) {
    const t = await getTranslations("admin");
    return <Forbidden title={t("forbiddenTitle")} body={t("forbiddenBody")} />;
  }
  const product = await getAdminProduct(ctx, id).catch((e) => {
    if (e instanceof ApiError && e.code === "NOT_FOUND") notFound();
    throw e;
  });
  const sp = await searchParams;
  const notice = typeof sp.notice === "string" ? sp.notice : undefined;
  // key: a fresh editor when switching products (e.g. after duplicating).
  return <ProductEditor key={product.id} product={product} options={await getEditorOptions(ctx)} notice={notice} />;
}

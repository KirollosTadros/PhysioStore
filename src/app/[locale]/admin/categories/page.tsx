import type { Metadata } from "next";
import { setRequestLocale } from "next-intl/server";
import { getTranslations } from "@/i18n/translate-server";
import { AdminBody, AdminPageHeader, Forbidden } from "@/components/admin/admin-page-header";
import { CategoryAdmin } from "@/components/admin/taxonomy-admin";
import { requireAdminPage } from "@/lib/server/admin-page";
import { listAdminCategories } from "@/lib/server/admin-taxonomy";

export async function generateMetadata({ params }: PageProps<"/[locale]/admin/categories">): Promise<Metadata> {
  const { locale } = await params;
  return { title: (await getTranslations({ locale, namespace: "admin.categories" }))("title") };
}

export default async function AdminCategoriesPage({ params }: PageProps<"/[locale]/admin/categories">) {
  const { locale } = await params;
  setRequestLocale(locale);
  const ctx = await requireAdminPage(locale, "/admin/categories", "admin");
  const t = await getTranslations("admin");
  if (ctx.forbidden) return <Forbidden title={t("forbiddenTitle")} body={t("forbiddenBody")} />;
  return (
    <>
      <AdminPageHeader title={t("categories.title")} />
      <AdminBody>
        <CategoryAdmin categories={await listAdminCategories(ctx)} />
      </AdminBody>
    </>
  );
}

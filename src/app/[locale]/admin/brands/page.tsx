import type { Metadata } from "next";
import { setRequestLocale } from "next-intl/server";
import { getTranslations } from "@/i18n/translate-server";
import { AdminBody, AdminPageHeader, Forbidden } from "@/components/admin/admin-page-header";
import { BrandAdmin } from "@/components/admin/taxonomy-admin";
import { requireAdminPage } from "@/lib/server/admin-page";
import { listAdminBrands } from "@/lib/server/admin-taxonomy";

export async function generateMetadata({ params }: PageProps<"/[locale]/admin/brands">): Promise<Metadata> {
  const { locale } = await params;
  return { title: (await getTranslations({ locale, namespace: "admin.brands" }))("title") };
}

export default async function AdminBrandsPage({ params }: PageProps<"/[locale]/admin/brands">) {
  const { locale } = await params;
  setRequestLocale(locale);
  const ctx = await requireAdminPage(locale, "/admin/brands", "admin");
  const t = await getTranslations("admin");
  if (ctx.forbidden) return <Forbidden title={t("forbiddenTitle")} body={t("forbiddenBody")} />;
  return (
    <>
      <AdminPageHeader title={t("brands.title")} />
      <AdminBody>
        <BrandAdmin brands={await listAdminBrands(ctx)} />
      </AdminBody>
    </>
  );
}

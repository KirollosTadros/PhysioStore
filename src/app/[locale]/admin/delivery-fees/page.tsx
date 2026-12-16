import type { Metadata } from "next";
import { setRequestLocale } from "next-intl/server";
import { getTranslations } from "@/i18n/translate-server";
import { AdminBody, AdminPageHeader, Forbidden } from "@/components/admin/admin-page-header";
import { FeesAdmin } from "@/components/admin/fees-admin";
import { requireAdminPage } from "@/lib/server/admin-page";
import { listGovernoratesAdmin } from "@/lib/server/admin-ops";

export async function generateMetadata({ params }: PageProps<"/[locale]/admin/delivery-fees">): Promise<Metadata> {
  const { locale } = await params;
  return { title: (await getTranslations({ locale, namespace: "admin.fees" }))("title") };
}

export default async function AdminFeesPage({ params }: PageProps<"/[locale]/admin/delivery-fees">) {
  const { locale } = await params;
  setRequestLocale(locale);
  const ctx = await requireAdminPage(locale, "/admin/delivery-fees", "admin");
  const ta = await getTranslations("admin");
  if (ctx.forbidden) return <Forbidden title={ta("forbiddenTitle")} body={ta("forbiddenBody")} />;
  return (
    <>
      <AdminPageHeader title={ta("fees.title")}>
        <p className="mt-1 text-[14px] text-muted">{ta("fees.lead")}</p>
      </AdminPageHeader>
      <AdminBody>
        <FeesAdmin governorates={await listGovernoratesAdmin(ctx)} />
      </AdminBody>
    </>
  );
}

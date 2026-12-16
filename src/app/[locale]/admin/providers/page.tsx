import type { Metadata } from "next";
import { setRequestLocale } from "next-intl/server";
import { getTranslations } from "@/i18n/translate-server";
import { AdminBody, AdminPageHeader } from "@/components/admin/admin-page-header";
import { ProviderAdmin } from "@/components/admin/provider-admin";
import { requireAdminPage } from "@/lib/server/admin-page";
import { listProviders } from "@/lib/server/admin-ops";

export async function generateMetadata({ params }: PageProps<"/[locale]/admin/providers">): Promise<Metadata> {
  const { locale } = await params;
  return { title: (await getTranslations({ locale, namespace: "admin.providers" }))("title") };
}

export default async function AdminProvidersPage({ params }: PageProps<"/[locale]/admin/providers">) {
  const { locale } = await params;
  setRequestLocale(locale);
  const ctx = await requireAdminPage(locale, "/admin/providers");
  const t = await getTranslations("admin.providers");
  return (
    <>
      <AdminPageHeader title={t("title")} />
      <AdminBody>
        <ProviderAdmin providers={await listProviders(ctx)} canEdit={ctx.profile.role === "admin"} />
      </AdminBody>
    </>
  );
}

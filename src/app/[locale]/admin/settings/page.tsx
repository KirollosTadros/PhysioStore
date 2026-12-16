import type { Metadata } from "next";
import { setRequestLocale } from "next-intl/server";
import { getTranslations } from "@/i18n/translate-server";
import { AdminBody, AdminPageHeader, Forbidden } from "@/components/admin/admin-page-header";
import { SettingsForm } from "@/components/admin/settings-form";
import { requireAdminPage } from "@/lib/server/admin-page";
import { getSettings } from "@/lib/server/admin-ops";
import { publicEnv } from "@/lib/env";

export async function generateMetadata({ params }: PageProps<"/[locale]/admin/settings">): Promise<Metadata> {
  const { locale } = await params;
  return { title: (await getTranslations({ locale, namespace: "admin.settings" }))("title") };
}

export default async function AdminSettingsPage({ params }: PageProps<"/[locale]/admin/settings">) {
  const { locale } = await params;
  setRequestLocale(locale);
  const ctx = await requireAdminPage(locale, "/admin/settings", "admin");
  const ta = await getTranslations("admin");
  if (ctx.forbidden) return <Forbidden title={ta("forbiddenTitle")} body={ta("forbiddenBody")} />;
  return (
    <>
      <AdminPageHeader title={ta("settings.title")} />
      <AdminBody>
        <SettingsForm initial={await getSettings(ctx)} whatsappNumber={publicEnv.whatsappNumber} />
      </AdminBody>
    </>
  );
}

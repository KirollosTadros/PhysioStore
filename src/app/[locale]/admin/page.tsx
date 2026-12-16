import { getTranslations, setRequestLocale } from "next-intl/server";
import { AdminBody, AdminPageHeader } from "@/components/admin/admin-page-header";
import { requireAdminPage } from "@/lib/server/admin-page";

// Placeholder until the M5 dashboard (waiting list, expiring quotes).
export default async function AdminHome({ params }: PageProps<"/[locale]/admin">) {
  const { locale } = await params;
  setRequestLocale(locale);
  const ctx = await requireAdminPage(locale, "/admin");
  const t = await getTranslations("admin");
  const { data } = await ctx.supabase.rpc("admin_dashboard");
  const counts = (data ?? {}) as Record<string, number>;
  return (
    <>
      <AdminPageHeader title={t("nav.dashboard")} />
      <AdminBody>
        <dl className="grid grid-cols-2 gap-3 md:grid-cols-4">
          {Object.entries(counts).map(([k, v]) => (
            <div key={k} className="rounded-[14px] border border-border bg-surface p-4">
              <dt className="text-[13px] text-muted">{k}</dt>
              <dd className="mt-1 text-[28px] font-semibold tabular-nums">{v}</dd>
            </div>
          ))}
        </dl>
      </AdminBody>
    </>
  );
}

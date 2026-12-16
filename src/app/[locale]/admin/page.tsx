import type { Metadata } from "next";
import { AlertTriangle, ArrowLeft, ArrowRight, CalendarPlus, ClipboardCheck, Clock3, Hourglass } from "lucide-react";
import { setRequestLocale } from "next-intl/server";
import { getTranslations } from "@/i18n/translate-server";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { AdminBody, AdminPageHeader } from "@/components/admin/admin-page-header";
import { StatusBadge } from "@/components/shop/status-badge";
import { requireAdminPage } from "@/lib/server/admin-page";
import { getDashboard, listStaffOrders } from "@/lib/server/admin-orders";
import { formatPriceRange } from "@/lib/money";
import { formatAge } from "@/lib/dates";
import { cn } from "@/lib/utils";
import { formatNumber } from "@/lib/digits";

export async function generateMetadata({ params }: PageProps<"/[locale]/admin">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "admin.dashboard" });
  return { title: t("title") };
}

const DAY = 24 * 3600e3;

export default async function AdminHome({ params }: PageProps<"/[locale]/admin">) {
  const { locale: l } = await params;
  const locale = l as Locale;
  setRequestLocale(locale);
  const ctx = await requireAdminPage(locale, "/admin");
  const [t, ts, counts, waiting] = await Promise.all([
    getTranslations("admin.dashboard"),
    getTranslations("admin.staffStatus"),
    getDashboard(ctx),
    listStaffOrders(ctx, { tab: "waiting" }),
  ]);
  // eslint-disable-next-line react-hooks/purity -- server render time is the reference for "waiting"
  const now = Date.now();
  const Arrow = locale === "ar" ? ArrowLeft : ArrowRight;

  const tiles = [
    { key: "waitingForPrice", value: counts.waitingForPrice, Icon: Hourglass, href: "/admin/orders", urgent: false },
    { key: "waitingOver24h", value: counts.waitingOver24h, Icon: AlertTriangle, href: "/admin/orders", urgent: counts.waitingOver24h > 0 },
    { key: "quotesExpiringSoon", value: counts.quotesExpiringSoon, Icon: Clock3, href: "/admin/orders?tab=quoted", urgent: false },
    { key: "acceptedOrders", value: counts.acceptedOrders, Icon: ClipboardCheck, href: "/admin/orders?tab=active", urgent: false },
    { key: "newToday", value: counts.newToday, Icon: CalendarPlus, href: "/admin/orders?tab=all", urgent: false },
  ] as const;

  return (
    <>
      <AdminPageHeader title={t("title")} />
      <AdminBody className="space-y-8">
        <ul className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
          {tiles.map(({ key, value, Icon, href, urgent }) => (
            <li key={key} className={cn(key === "waitingForPrice" && "col-span-2 md:col-span-1")}>
              <Link
                href={href}
                className={cn(
                  "flex h-full flex-col justify-between gap-3 rounded-[14px] border bg-surface p-4 transition-colors hover:border-primary",
                  urgent ? "border-danger-fg/40 bg-danger-bg/40" : "border-border",
                )}
              >
                <span className={cn("flex items-center gap-2 text-[13px] font-semibold", urgent ? "text-danger-fg" : "text-muted")}>
                  <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                  {t(key)}
                </span>
                <span className={cn("text-[32px] font-semibold leading-none tabular-nums", urgent ? "text-danger-fg" : "text-ink")}>{formatNumber(value, locale)}</span>
              </Link>
            </li>
          ))}
        </ul>

        <section aria-labelledby="oldest-title" className="rounded-[14px] border border-border bg-surface">
          <div className="flex items-center justify-between gap-3 border-b border-border px-5 py-4">
            <h2 id="oldest-title" className="text-[17px] font-semibold text-ink">
              {t("oldestWaiting")}
            </h2>
            <Link href="/admin/orders" className="inline-flex min-h-10 items-center gap-1 text-[14px] font-semibold text-primary hover:underline">
              {t("seeAll")}
              <Arrow className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>
          {waiting.items.length === 0 ? (
            <p className="px-5 py-8 text-center text-muted">{t("nothingWaiting")}</p>
          ) : (
            <ul className="divide-y divide-border">
              {waiting.items.slice(0, 8).map((o) => {
                const late = now - new Date(o.statusChangedAt).getTime() > DAY;
                return (
                  <li key={o.id}>
                    <Link href={`/admin/orders/${o.id}`} className={cn("flex flex-wrap items-center gap-x-4 gap-y-1 px-5 py-3 hover:bg-primary-tint/40", late && "bg-danger-bg/30")}>
                      <span className="w-24 font-semibold text-primary">{o.number}</span>
                      <span className="min-w-0 flex-1 truncate text-ink">{o.customerName ?? "—"}</span>
                      <span className="hidden text-[14px] tabular-nums text-muted sm:inline">{formatPriceRange(o.estimateMin, o.estimateMax, locale)}</span>
                      <StatusBadge status={o.status} label={ts(o.status)} />
                      <span className={cn("inline-flex w-20 items-center justify-end gap-1 text-[14px] font-semibold tabular-nums", late ? "text-danger-fg" : "text-muted")}>
                        {late && <AlertTriangle className="h-4 w-4" aria-hidden="true" />}
                        {formatAge(o.statusChangedAt, locale, now)}
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </AdminBody>
    </>
  );
}

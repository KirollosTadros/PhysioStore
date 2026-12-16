import type { Metadata } from "next";
import { AlertTriangle, ChevronLeft, ChevronRight, Search } from "lucide-react";
import { setRequestLocale } from "next-intl/server";
import { getTranslations } from "@/i18n/translate-server";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { AdminBody, AdminPageHeader } from "@/components/admin/admin-page-header";
import { StatusBadge } from "@/components/shop/status-badge";
import { inputClasses } from "@/components/ui/field";
import { requireAdminPage } from "@/lib/server/admin-page";
import { listStaffOrders, ORDER_TABS, staffOrderListSchema, type StaffOrderRow } from "@/lib/server/admin-orders";
import { searchParamsToObject } from "@/lib/server/product-query";
import { formatPrice, formatPriceRange } from "@/lib/money";
import { formatAge, formatDateTime } from "@/lib/dates";
import { formatEgyptianMobile } from "@/lib/phone";
import { cn } from "@/lib/utils";

export async function generateMetadata({ params }: PageProps<"/[locale]/admin/orders">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "admin.orders" });
  return { title: t("title") };
}

const DAY = 24 * 3600e3;

export default async function AdminOrdersPage({ params, searchParams }: PageProps<"/[locale]/admin/orders">) {
  const { locale: l } = await params;
  const locale = l as Locale;
  setRequestLocale(locale);
  const ctx = await requireAdminPage(locale, "/admin/orders");
  const [t, ts, tl] = await Promise.all([getTranslations("admin.orders"), getTranslations("admin.staffStatus"), getTranslations("listing")]);
  const sp = searchParamsToObject(await searchParams);
  const parsed = staffOrderListSchema.safeParse(sp);
  const input = parsed.success ? parsed.data : {};
  const tab = input.tab ?? "waiting";
  const result = await listStaffOrders(ctx, input);
  const pages = Math.max(1, Math.ceil(result.total / result.pageSize));
  // eslint-disable-next-line react-hooks/purity -- server render time is the reference for "waiting"
  const now = Date.now();
  const waitingTab = tab === "waiting";

  const href = (changes: { tab?: string; page?: number }) => {
    const q = new URLSearchParams();
    const nextTab = changes.tab ?? tab;
    if (nextTab !== "waiting") q.set("tab", nextTab);
    if (input.q) q.set("q", input.q);
    if (changes.page && changes.page > 1) q.set("page", String(changes.page));
    const s = q.toString();
    return `/admin/orders${s ? `?${s}` : ""}`;
  };
  const Prev = locale === "ar" ? ChevronRight : ChevronLeft;
  const Next = locale === "ar" ? ChevronLeft : ChevronRight;
  const amount = (o: StaffOrderRow) => (o.quoteTotal != null ? formatPrice(o.quoteTotal, locale) : formatPriceRange(o.estimateMin, o.estimateMax, locale));
  const overdue = (o: StaffOrderRow) => (o.status === "requested" || o.status === "checking") && now - new Date(o.statusChangedAt).getTime() > DAY;

  return (
    <>
      <AdminPageHeader title={t("title")} />
      <AdminBody>
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <nav aria-label={t("title")} className="-mx-1 relative overflow-x-auto px-1">
            <ul className="flex w-max gap-1 rounded-full border border-border bg-surface p-1">
              {ORDER_TABS.map((k) => (
                <li key={k}>
                  <Link
                    href={href({ tab: k, page: 1 })}
                    aria-current={tab === k ? "page" : undefined}
                    className={cn(
                      "inline-flex min-h-10 items-center rounded-full px-4 text-[14px] font-semibold transition-colors",
                      tab === k ? "bg-primary text-white" : "text-muted hover:text-ink",
                    )}
                  >
                    {t(`tabs.${k}`)}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
          <form role="search" action={`/${locale}/admin/orders`} className="relative w-full lg:w-80">
            {tab !== "waiting" && <input type="hidden" name="tab" value={tab} />}
            <label htmlFor="orders-q" className="sr-only">
              {t("searchLabel")}
            </label>
            <Search className="pointer-events-none absolute start-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" aria-hidden="true" />
            <input id="orders-q" name="q" type="search" defaultValue={input.q ?? ""} placeholder={t("search")} className={cn(inputClasses, "h-11 ps-10")} />
          </form>
        </div>

        <p className="mt-5 text-[14px] font-medium text-muted">
          {t("count", { count: result.total })}
          {waitingTab && result.total > 0 && <span className="ms-2 text-muted">· {t("oldestFirst")}</span>}
        </p>

        {result.items.length === 0 ? (
          <p className="mt-4 rounded-[14px] border border-border bg-surface p-8 text-center text-muted">{t("empty")}</p>
        ) : (
          <>
            {/* Table from md up; cards on phones. */}
            <div className="mt-3 hidden overflow-hidden rounded-[14px] border border-border bg-surface md:block">
              <table className="w-full text-start text-[14px]">
                <thead className="border-b border-border bg-background/60 text-[13px] text-muted">
                  <tr>
                    <th scope="col" className="px-4 py-3 text-start font-semibold">{t("order")}</th>
                    <th scope="col" className="px-4 py-3 text-start font-semibold">{t("customer")}</th>
                    <th scope="col" className="px-4 py-3 text-start font-semibold">{t("amount")}</th>
                    <th scope="col" className="px-4 py-3 text-start font-semibold">{t("status")}</th>
                    <th scope="col" className="px-4 py-3 text-start font-semibold">{waitingTab ? t("waiting") : t("placed")}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {result.items.map((o) => (
                    <tr key={o.id} className={cn("transition-colors hover:bg-primary-tint/40", overdue(o) && "bg-danger-bg/40")}>
                      <td className="px-4 py-3 align-top">
                        <Link href={`/admin/orders/${o.id}`} className="font-semibold text-primary underline-offset-4 hover:underline">
                          {o.number}
                        </Link>
                        <div className="text-[13px] text-muted">{t("itemsCount", { count: o.itemCount })}</div>
                      </td>
                      <td className="px-4 py-3 align-top">
                        <div className="font-medium text-ink">{o.customerName ?? "—"}</div>
                        <div className="text-[13px] text-muted">
                          {o.customerPhone && <span dir="ltr">{formatEgyptianMobile(o.customerPhone)}</span>}
                          {o.governorate && <span> · {locale === "ar" ? o.governorateAr ?? o.governorate : o.governorate}</span>}
                        </div>
                      </td>
                      <td className="px-4 py-3 align-top tabular-nums">
                        <div className="font-semibold text-ink">{amount(o)}</div>
                        <div className="text-[13px] text-muted">{o.quoteTotal != null ? t("quoteTotal") : t("estimate")}</div>
                      </td>
                      <td className="px-4 py-3 align-top">
                        <StatusBadge status={o.status} label={ts(o.status)} />
                      </td>
                      <td className="px-4 py-3 align-top">
                        {waitingTab ? (
                          <span className={cn("inline-flex items-center gap-1.5 font-semibold tabular-nums", overdue(o) ? "text-danger-fg" : "text-ink")}>
                            {overdue(o) && <AlertTriangle className="h-4 w-4" aria-hidden="true" />}
                            {formatAge(o.statusChangedAt, locale, now)}
                            {overdue(o) && <span className="sr-only"> ({t("overdue")})</span>}
                          </span>
                        ) : (
                          <span className="text-muted">{formatDateTime(o.createdAt, locale)}</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <ul className="mt-3 grid gap-3 md:hidden">
              {result.items.map((o) => (
                <li key={o.id}>
                  <Link
                    href={`/admin/orders/${o.id}`}
                    className={cn("block rounded-[14px] border bg-surface p-4", overdue(o) ? "border-danger-fg/40 bg-danger-bg/30" : "border-border")}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="font-semibold text-primary">{o.number}</p>
                        <p className="text-[14px] text-ink">{o.customerName ?? "—"}</p>
                      </div>
                      <StatusBadge status={o.status} label={ts(o.status)} />
                    </div>
                    <div className="mt-2 flex items-center justify-between gap-3 text-[14px]">
                      <span className="font-semibold tabular-nums text-ink">{amount(o)}</span>
                      <span className={cn("inline-flex items-center gap-1 tabular-nums", overdue(o) ? "font-semibold text-danger-fg" : "text-muted")}>
                        {overdue(o) && <AlertTriangle className="h-4 w-4" aria-hidden="true" />}
                        {formatAge(waitingTab ? o.statusChangedAt : o.createdAt, locale, now)}
                      </span>
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          </>
        )}

        {pages > 1 && (
          <nav aria-label={tl("resultsNav")} className="mt-6 flex items-center justify-center gap-2">
            {result.page > 1 && (
              <Link href={href({ page: result.page - 1 })} className="inline-flex min-h-11 items-center gap-1 rounded-[8px] border border-border bg-surface px-3 font-semibold text-ink">
                <Prev className="h-4 w-4" aria-hidden="true" />
                {tl("previous")}
              </Link>
            )}
            <span className="px-2 text-[14px] text-muted">{tl("page", { page: result.page, pages })}</span>
            {result.page < pages && (
              <Link href={href({ page: result.page + 1 })} className="inline-flex min-h-11 items-center gap-1 rounded-[8px] border border-border bg-surface px-3 font-semibold text-ink">
                {tl("next")}
                <Next className="h-4 w-4" aria-hidden="true" />
              </Link>
            )}
          </nav>
        )}
      </AdminBody>
    </>
  );
}

import type { Metadata } from "next";
import { Search, ShieldCheck, ShieldOff } from "lucide-react";
import { setRequestLocale } from "next-intl/server";
import { getTranslations } from "@/i18n/translate-server";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { AdminBody, AdminPageHeader, Forbidden } from "@/components/admin/admin-page-header";
import { UserRoleControl } from "@/components/admin/user-role";
import { Badge } from "@/components/ui/badge";
import { inputClasses } from "@/components/ui/field";
import { requireAdminPage } from "@/lib/server/admin-page";
import { listUsers, ROLES, userListSchema } from "@/lib/server/admin-ops";
import { searchParamsToObject } from "@/lib/server/product-query";
import { formatDate } from "@/lib/dates";
import { formatEgyptianMobile } from "@/lib/phone";
import { cn } from "@/lib/utils";
import { formatNumber } from "@/lib/digits";

export async function generateMetadata({ params }: PageProps<"/[locale]/admin/users">): Promise<Metadata> {
  const { locale } = await params;
  return { title: (await getTranslations({ locale, namespace: "admin.users" }))("title") };
}

export default async function AdminUsersPage({ params, searchParams }: PageProps<"/[locale]/admin/users">) {
  const { locale: l } = await params;
  const locale = l as Locale;
  setRequestLocale(locale);
  const ctx = await requireAdminPage(locale, "/admin/users", "admin");
  const [ta, t, tr, tl] = await Promise.all([getTranslations("admin"), getTranslations("admin.users"), getTranslations("admin.roles"), getTranslations("listing")]);
  if (ctx.forbidden) return <Forbidden title={ta("forbiddenTitle")} body={ta("forbiddenBody")} />;
  const parsed = userListSchema.safeParse(searchParamsToObject(await searchParams));
  const input = parsed.success ? parsed.data : {};
  const result = await listUsers(ctx, input);
  const pages = Math.max(1, Math.ceil(result.total / result.pageSize));
  const href = (changes: { role?: string | null; page?: number }) => {
    const q = new URLSearchParams();
    const role = changes.role === undefined ? input.role : changes.role;
    if (input.q) q.set("q", input.q);
    if (role) q.set("role", role);
    if (changes.page && changes.page > 1) q.set("page", String(changes.page));
    const s = q.toString();
    return `/admin/users${s ? `?${s}` : ""}`;
  };

  return (
    <>
      <AdminPageHeader title={t("title")} />
      <AdminBody>
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <ul className="flex w-max gap-1 rounded-full border border-border bg-surface p-1">
            {[null, ...ROLES].map((r) => (
              <li key={r ?? "all"}>
                <Link
                  href={href({ role: r, page: 1 })}
                  aria-current={(input.role ?? null) === r ? "page" : undefined}
                  className={cn("inline-flex min-h-10 items-center rounded-full px-4 text-[14px] font-semibold", (input.role ?? null) === r ? "bg-primary text-white" : "text-muted hover:text-ink")}
                >
                  {r ? tr(r) : t("all")}
                </Link>
              </li>
            ))}
          </ul>
          <form role="search" action={`/${locale}/admin/users`} className="relative w-full md:w-80">
            {input.role && <input type="hidden" name="role" value={input.role} />}
            <label htmlFor="users-q" className="sr-only">{t("searchLabel")}</label>
            <Search className="pointer-events-none absolute start-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" aria-hidden="true" />
            <input id="users-q" name="q" type="search" defaultValue={input.q ?? ""} placeholder={t("search")} className={cn(inputClasses, "h-11 ps-10")} />
          </form>
        </div>
        <p className="mt-5 text-[14px] font-medium text-muted">{t("count", { count: result.total })}</p>

        {result.items.length === 0 ? (
          <p className="mt-3 rounded-[14px] border border-border bg-surface p-8 text-center text-muted">{t("empty")}</p>
        ) : (
          <ul className="mt-3 divide-y divide-border overflow-hidden rounded-[14px] border border-border bg-surface">
            {result.items.map((u) => {
              const self = u.id === ctx.user.id;
              const name = u.fullName ?? u.email ?? "—";
              return (
                <li key={u.id} className="grid gap-3 px-4 py-4 md:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_auto] md:items-center">
                  <div className="min-w-0">
                    <p className="flex flex-wrap items-center gap-2 font-semibold text-ink">
                      {name}
                      {self && <Badge tone="info">{t("you")}</Badge>}
                    </p>
                    <p className="truncate text-[14px] text-muted" dir="ltr" style={{ textAlign: locale === "ar" ? "right" : "left" }}>
                      {u.email}
                      {u.phone && ` · ${formatEgyptianMobile(u.phone)}`}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-x-4 gap-y-1 text-[13px] text-muted">
                    <span>{t("joined")}: {formatDate(u.createdAt, locale)}</span>
                    <span>{t("orders")}: {formatNumber(u.orderCount, locale)}</span>
                    {u.role !== "customer" && (
                      <span className={cn("inline-flex items-center gap-1", u.hasMfa ? "text-success-fg" : "text-danger-fg")}>
                        {u.hasMfa ? <ShieldCheck className="h-4 w-4" aria-hidden="true" /> : <ShieldOff className="h-4 w-4" aria-hidden="true" />}
                        {t("twoFactor")}: {u.hasMfa ? t("on") : t("off")}
                      </span>
                    )}
                  </div>
                  <UserRoleControl userId={u.id} name={name} role={u.role} isSelf={self} />
                </li>
              );
            })}
          </ul>
        )}
        {pages > 1 && (
          <nav aria-label={tl("resultsNav")} className="mt-6 flex items-center justify-center gap-3 text-[14px]">
            {result.page > 1 && <Link href={href({ page: result.page - 1 })} className="font-semibold text-primary">{tl("previous")}</Link>}
            <span className="text-muted">{tl("page", { page: result.page, pages })}</span>
            {result.page < pages && <Link href={href({ page: result.page + 1 })} className="font-semibold text-primary">{tl("next")}</Link>}
          </nav>
        )}
      </AdminBody>
    </>
  );
}

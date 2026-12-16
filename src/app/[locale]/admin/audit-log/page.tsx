import type { Metadata } from "next";
import { setRequestLocale } from "next-intl/server";
import { getTranslations } from "@/i18n/translate-server";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { AdminBody, AdminPageHeader, Forbidden } from "@/components/admin/admin-page-header";
import { requireAdminPage } from "@/lib/server/admin-page";
import { auditEntities, auditListSchema, listAudit, type AuditEntry } from "@/lib/server/admin-ops";
import { searchParamsToObject } from "@/lib/server/product-query";
import { formatDateTime } from "@/lib/dates";
import { cn } from "@/lib/utils";

export async function generateMetadata({ params }: PageProps<"/[locale]/admin/audit-log">): Promise<Metadata> {
  const { locale } = await params;
  return { title: (await getTranslations({ locale, namespace: "admin.audit" }))("title") };
}

const HIDDEN = new Set(["id", "created_at", "updated_at", "updated_by", "search_text"]);

/** Only the fields that changed (or all fields for create/delete), as short "key: value" pairs. */
function changes(e: AuditEntry) {
  const before = e.before ?? {};
  const after = e.after ?? {};
  const keys = [...new Set([...Object.keys(before), ...Object.keys(after)])].filter((k) => !HIDDEN.has(k));
  const show = (x: unknown) => (x === null || x === undefined ? "—" : typeof x === "object" ? JSON.stringify(x).slice(0, 120) : String(x).slice(0, 120));
  return keys
    .filter((k) => !(e.before && e.after) || JSON.stringify(before[k]) !== JSON.stringify(after[k]))
    .slice(0, 8)
    .map((k) => ({ key: k, before: e.before ? show(before[k]) : null, after: e.after ? show(after[k]) : null }));
}

export default async function AuditLogPage({ params, searchParams }: PageProps<"/[locale]/admin/audit-log">) {
  const { locale: l } = await params;
  const locale = l as Locale;
  setRequestLocale(locale);
  const ctx = await requireAdminPage(locale, "/admin/audit-log", "admin");
  const ta = await getTranslations("admin");
  if (ctx.forbidden) return <Forbidden title={ta("forbiddenTitle")} body={ta("forbiddenBody")} />;
  const [t, tl] = await Promise.all([getTranslations("admin.audit"), getTranslations("listing")]);
  const parsed = auditListSchema.safeParse(searchParamsToObject(await searchParams));
  const input = parsed.success ? parsed.data : {};
  const [result, entities] = await Promise.all([listAudit(ctx, input), auditEntities(ctx)]);
  const pages = Math.max(1, Math.ceil(result.total / result.pageSize));
  const href = (entity?: string | null, page?: number) => {
    const q = new URLSearchParams();
    const en = entity === undefined ? input.entity : entity;
    if (en) q.set("entity", en);
    if (page && page > 1) q.set("page", String(page));
    const s = q.toString();
    return `/admin/audit-log${s ? `?${s}` : ""}`;
  };

  return (
    <>
      <AdminPageHeader title={t("title")}>
        <p className="mt-1 text-[14px] text-muted">{t("lead")}</p>
      </AdminPageHeader>
      <AdminBody>
        <nav aria-label={t("filter")} className="-mx-1 relative overflow-x-auto px-1">
          <ul className="flex w-max gap-1 rounded-full border border-border bg-surface p-1">
            {[null, ...entities].map((en) => (
              <li key={en ?? "all"}>
                <Link
                  href={href(en, 1)}
                  aria-current={(input.entity ?? null) === en ? "page" : undefined}
                  className={cn("inline-flex min-h-10 items-center rounded-full px-4 text-[14px] font-semibold", (input.entity ?? null) === en ? "bg-primary text-white" : "text-muted hover:text-ink")}
                >
                  {en === null ? t("all") : t.has(`entities.${en}`) ? t(`entities.${en}`) : en}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        {result.items.length === 0 ? (
          <p className="mt-4 rounded-[14px] border border-border bg-surface p-8 text-center text-muted">{t("empty")}</p>
        ) : (
          <ol className="mt-4 divide-y divide-border overflow-hidden rounded-[14px] border border-border bg-surface">
            {result.items.map((e) => (
              <li key={e.id} className="grid gap-2 px-4 py-3 md:grid-cols-[180px_minmax(0,1fr)]">
                <div className="text-[13px] text-muted">
                  <p className="tabular-nums">{formatDateTime(e.createdAt, locale)}</p>
                  <p className="font-semibold text-ink">{e.actor ?? t("system")}</p>
                </div>
                <div className="min-w-0">
                  <p className="text-[14px]">
                    <code className="rounded bg-neutral-bg px-1.5 py-0.5 text-[13px] font-semibold text-ink" dir="ltr">{e.action}</code>
                    {e.entityId && (
                      <span className="ms-2 text-[12px] text-muted" dir="ltr" title={e.entityId} data-raw="">
                        {/^[0-9a-f-]{36}$/.test(e.entityId) ? e.entityId.slice(0, 8) : e.entityId}
                      </span>
                    )}
                  </p>
                  <dl className="mt-1.5 grid gap-0.5 text-[13px]" dir="ltr">
                    {changes(e).map((c) => (
                      <div key={c.key} className="flex flex-wrap gap-x-2">
                        <dt className="font-semibold text-muted">{c.key}:</dt>
                        <dd className="min-w-0 break-all text-ink" data-raw="" dir="ltr">
                          {c.before !== null && c.after !== null ? (
                            <>
                              <span className="text-danger-fg line-through decoration-1">{c.before}</span> → <span className="text-success-fg">{c.after}</span>
                            </>
                          ) : (
                            (c.after ?? c.before)
                          )}
                        </dd>
                      </div>
                    ))}
                  </dl>
                </div>
              </li>
            ))}
          </ol>
        )}
        {pages > 1 && (
          <nav aria-label={tl("resultsNav")} className="mt-6 flex items-center justify-center gap-3 text-[14px]">
            {result.page > 1 && <Link href={href(undefined, result.page - 1)} className="font-semibold text-primary">{tl("previous")}</Link>}
            <span className="text-muted">{tl("page", { page: result.page, pages })}</span>
            {result.page < pages && <Link href={href(undefined, result.page + 1)} className="font-semibold text-primary">{tl("next")}</Link>}
          </nav>
        )}
      </AdminBody>
    </>
  );
}

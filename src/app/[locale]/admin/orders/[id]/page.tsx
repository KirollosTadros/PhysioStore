import type { Metadata } from "next";
import Image from "next/image";
import { notFound } from "next/navigation";
import { ChevronLeft, ChevronRight, Lock, MapPin, MessageSquareText, Phone } from "lucide-react";
import { setRequestLocale } from "next-intl/server";
import { getTranslations } from "@/i18n/translate-server";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { AdminBody, AdminPageHeader } from "@/components/admin/admin-page-header";
import { QuoteEditor } from "@/components/admin/orders/quote-editor";
import { NoteForm, StatusActions } from "@/components/admin/orders/order-actions";
import { StatusBadge } from "@/components/shop/status-badge";
import { WhatsAppIcon } from "@/components/shop/whatsapp";
import { Badge } from "@/components/ui/badge";
import { requireAdminPage } from "@/lib/server/admin-page";
import { getStaffOrder, type StaffOrderDetail } from "@/lib/server/admin-orders";
import { ApiError } from "@/lib/server/errors";
import { formatPrice, formatPriceRange } from "@/lib/money";
import { formatDateTime } from "@/lib/dates";
import { formatEgyptianMobile } from "@/lib/phone";
import { imageUrl } from "@/lib/images";
import { cn } from "@/lib/utils";
import { formatNumber } from "@/lib/digits";

export const metadata: Metadata = { robots: { index: false } };

const QUOTABLE = ["requested", "checking", "quoted"];

function Card({ title, children, className, aside }: { title: string; children: React.ReactNode; className?: string; aside?: React.ReactNode }) {
  return (
    <section className={cn("rounded-[14px] border border-border bg-surface p-5", className)}>
      <div className="mb-3 flex items-center justify-between gap-3">
        <h2 className="text-[17px] font-semibold text-ink">{title}</h2>
        {aside}
      </div>
      {children}
    </section>
  );
}

export default async function AdminOrderPage({ params }: PageProps<"/[locale]/admin/orders/[id]">) {
  const { locale: l, id } = await params;
  const locale = l as Locale;
  setRequestLocale(locale);
  const ctx = await requireAdminPage(locale, `/admin/orders/${id}`);
  let order: StaffOrderDetail;
  try {
    order = await getStaffOrder(ctx, id);
  } catch (e) {
    if (e instanceof ApiError && e.code === "NOT_FOUND") notFound();
    throw e;
  }
  const [t, ts, tq, tp, tacc] = await Promise.all([
    getTranslations("admin.order"),
    getTranslations("admin.staffStatus"),
    getTranslations("admin.quote"),
    getTranslations("paymentStatus"),
    getTranslations("account"),
  ]);
  const [{ data: providers }, { data: setting }, { data: gov }] = await Promise.all([
    ctx.supabase.from("providers").select("id, name").order("name"),
    ctx.supabase.from("settings").select("value").eq("key", "quote_default_hours").maybeSingle(),
    ctx.supabase.from("governorates").select("delivery_fee").eq("id", Number(order.address.governorateId ?? 0)).maybeSingle(),
  ]);
  const ar = locale === "ar";
  const Back = ar ? ChevronRight : ChevronLeft;
  const a = order.address as Record<string, string | null>;
  const phone = order.contact.phone ?? null;
  const name = (x: { nameAr: string; nameEn: string }) => (ar ? x.nameAr : x.nameEn);
  const current = order.quotes.find((q) => q.status === "active" || q.status === "accepted") ?? null;
  const canQuote = QUOTABLE.includes(order.status);
  const isAdmin = ctx.profile.role === "admin";

  return (
    <>
      <AdminPageHeader
        title={
          <span className="flex flex-wrap items-center gap-3">
            {order.number}
            <StatusBadge status={order.status} label={ts(order.status)} />
            <Badge tone={order.paymentStatus === "paid" ? "success" : "neutral"}>{tp(order.paymentStatus)}</Badge>
          </span>
        }
      >
        <Link href="/admin/orders" className="mt-1 inline-flex min-h-9 items-center gap-1 text-[14px] font-semibold text-primary hover:underline">
          <Back className="h-4 w-4" aria-hidden="true" />
          {t("back")}
        </Link>
        <p className="text-[14px] text-muted">{t("placed", { date: formatDateTime(order.createdAt, locale) })}</p>
      </AdminPageHeader>

      <AdminBody className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div className="min-w-0 space-y-6">
          <Card title={t("items")}>
            <ul className="divide-y divide-border">
              {order.items.map((i) => (
                <li key={i.id} className="flex items-center gap-3 py-3 first:pt-0 last:pb-0">
                  <span className="relative h-12 w-12 shrink-0 overflow-hidden rounded-[8px] border border-border bg-background">
                    <Image src={imageUrl(i.imagePath)} alt="" fill sizes="48px" className="object-cover" unoptimized={i.imagePath?.endsWith(".svg")} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold text-ink">
                      {name(i)} <span className="font-normal text-muted">× {formatNumber(i.quantity, locale)}</span>
                    </p>
                    <p className="text-[13px] text-muted">
                      {t("estimate")}: {formatPriceRange(i.priceMin, i.priceMax, locale)} {t("each")}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
            <p className="mt-3 border-t border-border pt-3 text-[14px] text-muted">
              {t("estimate")}: <span className="font-semibold text-ink tabular-nums">{formatPriceRange(order.estimateMin, order.estimateMax, locale)}</span>
            </p>
            {order.customerNote && (
              <div className="mt-3 flex gap-2 rounded-[10px] bg-info-bg/60 p-3 text-[14px]">
                <MessageSquareText className="mt-0.5 h-4 w-4 shrink-0 text-info-fg" aria-hidden="true" />
                <div>
                  <p className="font-semibold text-ink">{t("customerNote")}</p>
                  <p className="text-ink">{order.customerNote}</p>
                </div>
              </div>
            )}
          </Card>

          {canQuote && (
            <Card
              title={order.quotes.length ? t("requote") : t("newQuote")}
              aside={
                <span className="inline-flex items-center gap-1 text-[12px] font-semibold text-muted">
                  <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                  {tq("margin")}
                </span>
              }
            >
              <QuoteEditor
                order={order}
                providers={providers ?? []}
                defaultDeliveryFee={gov?.delivery_fee ?? 0}
                defaultHours={Number(setting?.value ?? 48)}
              />
            </Card>
          )}

          {order.quotes.length > 0 && (
            <Card title={t("quoteHistory")}>
              <ol className="space-y-4">
                {order.quotes.map((q) => (
                  <li key={q.id} className={cn("rounded-[12px] border p-4", q === current ? "border-primary/40 bg-primary-tint/30" : "border-border")}>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="font-semibold text-ink">
                        {t("version", { version: q.version })} · <span className="tabular-nums">{formatPrice(q.total, locale)}</span>
                      </p>
                      <Badge tone={q.status === "accepted" ? "success" : q.status === "active" ? "warning" : "neutral"}>{tq(`quoteStatus.${q.status}`)}</Badge>
                    </div>
                    <p className="mt-1 text-[13px] text-muted">
                      {formatDateTime(q.createdAt, locale)}
                      {q.createdBy && <> · {t("sentBy", { name: q.createdBy })}</>}
                      {" · "}
                      {q.decidedAt ? t("decidedAt", { date: formatDateTime(q.decidedAt, locale) }) : t("validUntil", { date: formatDateTime(q.expiresAt, locale) })}
                    </p>
                    {/* Phones: one block per line; four columns do not fit. */}
                    <ul className="mt-3 divide-y divide-border text-[13px] sm:hidden">
                      {q.items.map((i) => (
                        <li key={i.id} className="py-2">
                          <p className="text-ink">
                            {name(i)} × {formatNumber(i.quantity, locale)}
                            {i.isSubstitute && <span className="ms-1 text-primary">({t("substitute")})</span>}
                          </p>
                          <dl className="mt-1 grid grid-cols-[auto_1fr] gap-x-3 gap-y-0.5 text-muted">
                            <dt>{tq("unitPrice")}</dt>
                            <dd className="tabular-nums text-ink">{i.isAvailable && i.unitPrice != null ? formatPrice(i.unitPrice, locale) : <span className="text-danger-fg">{t("unavailableItem")}</span>}</dd>
                            <dt>{tq("provider")}</dt>
                            <dd>{i.providerName ?? "—"}</dd>
                            <dt>{tq("unitCost")}</dt>
                            <dd className="tabular-nums">{i.unitCost != null ? formatPrice(i.unitCost, locale) : "—"}</dd>
                          </dl>
                        </li>
                      ))}
                    </ul>
                    <div className="mt-3 hidden sm:block">
                      <table className="w-full text-[13px]">
                        <thead className="text-muted">
                          <tr>
                            <th className="py-1 text-start font-semibold">{t("items")}</th>
                            <th className="py-1 text-end font-semibold">{tq("unitPrice")}</th>
                            <th className="py-1 text-start font-semibold ps-4">{tq("provider")}</th>
                            <th className="py-1 text-end font-semibold">{tq("unitCost")}</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-border">
                          {q.items.map((i) => (
                            <tr key={i.id}>
                              <td className="py-1.5 text-ink">
                                {name(i)} × {formatNumber(i.quantity, locale)}
                                {i.isSubstitute && <span className="ms-1 text-primary">({t("substitute")})</span>}
                              </td>
                              <td className="py-1.5 text-end tabular-nums">{i.isAvailable && i.unitPrice != null ? formatPrice(i.unitPrice, locale) : <span className="text-danger-fg">{t("unavailableItem")}</span>}</td>
                              <td className="py-1.5 ps-4 text-muted">{i.providerName ?? "—"}</td>
                              <td className="py-1.5 text-end tabular-nums text-muted">{i.unitCost != null ? formatPrice(i.unitCost, locale) : "—"}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                    <p className="mt-2 text-[13px] text-muted">
                      {tq("deliveryFee")}: <span className="tabular-nums">{formatPrice(q.deliveryFee, locale)}</span>
                    </p>
                    {q.customerNote && <p className="mt-1 text-[13px] text-ink">“{q.customerNote}”</p>}
                  </li>
                ))}
              </ol>
            </Card>
          )}
        </div>

        <div className="space-y-6">
          <Card title={t("customer")}>
            <p className="font-semibold text-ink">{order.contact.fullName ?? a.recipientName ?? "—"}</p>
            {order.contact.email && <p className="text-[14px] text-muted break-all" dir="ltr">{order.contact.email}</p>}
            {phone && (
              <div className="mt-3 flex flex-wrap gap-2">
                <a href={`tel:${phone}`} className="inline-flex min-h-10 items-center gap-1.5 rounded-[8px] border border-border px-3 text-[14px] font-semibold text-ink hover:border-primary">
                  <Phone className="h-4 w-4" aria-hidden="true" />
                  <span dir="ltr">{formatEgyptianMobile(phone)}</span>
                </a>
                <a
                  href={`https://wa.me/${phone.replace(/^\+/, "")}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-10 items-center gap-1.5 rounded-[8px] border border-border px-3 text-[14px] font-semibold text-ink hover:border-primary"
                >
                  <WhatsAppIcon />
                  {t("whatsapp")}
                </a>
              </div>
            )}
            <p className="mt-3 text-[13px] text-muted">
              {t("language")}: {order.language === "ar" ? "العربية" : "English"}
            </p>
            <div className="mt-4 border-t border-border pt-4 text-[14px] leading-relaxed">
              <p className="mb-1 flex items-center gap-1.5 font-semibold text-ink">
                <MapPin className="h-4 w-4 text-primary" aria-hidden="true" />
                {t("address")}
              </p>
              {a.recipientName && <p className="text-ink">{a.recipientName}</p>}
              <p className="text-ink">{a.street}</p>
              <p className="text-ink">
                {[tacc("building", { building: a.building ?? "" }), a.floor && tacc("floor", { floor: a.floor }), a.apartment && tacc("apartment", { apartment: a.apartment })].filter(Boolean).join(ar ? "، " : ", ")}
              </p>
              <p className="text-muted">{a.city}, {ar ? a.governorateAr : a.governorateEn}</p>
              {a.landmark && <p className="text-muted">{a.landmark}</p>}
            </div>
          </Card>

          <Card title={t("actions")}>
            <StatusActions orderId={order.id} status={order.status} isAdmin={isAdmin} paymentStatus={order.paymentStatus} />
            {order.cancelReason && <p className="mt-3 text-[13px] text-muted">{t("cancelReason", { reason: order.cancelReason })}</p>}
          </Card>

          <Card title={t("notes")} aside={<span className="text-[12px] text-muted">{t("notesHint")}</span>}>
            <NoteForm orderId={order.id} />
            <ul className="mt-4 space-y-3">
              {order.notes.length === 0 && <li className="text-[14px] text-muted">{t("noNotes")}</li>}
              {order.notes.map((n) => (
                <li key={n.id} className="rounded-[10px] bg-background p-3 text-[14px]">
                  <p className="whitespace-pre-line text-ink">{n.note}</p>
                  <p className="mt-1 text-[12px] text-muted">
                    {n.author ?? t("system")} · {formatDateTime(n.createdAt, locale)}
                  </p>
                </li>
              ))}
            </ul>
          </Card>

          <Card title={t("payments")}>
            {order.payments.length === 0 ? (
              <p className="text-[14px] text-muted">{t("noPayments")}</p>
            ) : (
              <ul className="space-y-2 text-[14px]">
                {order.payments.map((p) => (
                  <li key={p.id} className="flex justify-between gap-3">
                    <span className="text-muted">
                      {formatDateTime(p.createdAt, locale)}
                      {p.recordedBy && ` · ${p.recordedBy}`}
                    </span>
                    <span className="font-semibold tabular-nums text-ink">{formatPrice(p.amount, locale)}</span>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card title={t("history")}>
            <ol className="space-y-2.5 text-[14px]">
              {order.events.map((e, k) => (
                <li key={k} className="flex gap-2">
                  <span aria-hidden="true" className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-primary" />
                  <span>
                    <span className="font-semibold text-ink">{ts(e.toStatus)}</span>
                    <span className="block text-[12px] text-muted">
                      {formatDateTime(e.createdAt, locale)} · {e.actor ? t("by", { name: e.actor }) : t("system")}
                    </span>
                  </span>
                </li>
              ))}
            </ol>
          </Card>
        </div>
      </AdminBody>
    </>
  );
}

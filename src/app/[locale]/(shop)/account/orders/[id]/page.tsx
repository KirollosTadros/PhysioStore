import Image from "next/image";
import { notFound, redirect } from "next/navigation";
import { AlertTriangle, ChevronLeft, ChevronRight, Clock3, MapPin, MessageSquareText, Phone, Truck, CircleCheck, CircleX, PackageCheck } from "lucide-react";
import { setRequestLocale } from "next-intl/server";
import { getTranslations } from "@/i18n/translate-server";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { getSessionContext } from "@/lib/server/auth";
import { getOwnOrder } from "@/lib/server/orders";
import { ApiError } from "@/lib/server/errors";
import { StatusBadge } from "@/components/shop/status-badge";
import { RangeBar } from "@/components/shop/price";
import { QuoteActions, RequoteButton, CancelOrderButton } from "@/components/orders/order-actions";
import { whatsappHref, WhatsAppIcon } from "@/components/shop/whatsapp";
import { buttonClasses } from "@/components/ui/button";
import { formatPrice, formatPriceRange } from "@/lib/money";
import { formatDateTime, hoursUntil } from "@/lib/dates";
import { formatEgyptianMobile } from "@/lib/phone";
import { imageUrl } from "@/lib/images";
import type { OrderView, QuoteItemView } from "@/lib/types";
import { cn } from "@/lib/utils";
import { formatNumber } from "@/lib/digits";

export const metadata = { robots: { index: false } };

export default async function OrderPage({ params, searchParams }: PageProps<"/[locale]/account/orders/[id]">) {
  const { locale: l, id } = await params;
  const locale = l as Locale;
  setRequestLocale(locale);
  const ctx = await getSessionContext();
  if (!ctx) redirect(`/${locale}/sign-in`);
  let order: OrderView;
  try {
    order = await getOwnOrder(ctx, id);
  } catch (e) {
    if (e instanceof ApiError && e.code === "NOT_FOUND") notFound();
    throw e;
  }
  const sp = await searchParams;
  const justSent = sp.sent === "1";
  const [t, tq, ts, tc, tp] = await Promise.all([
    getTranslations("account"),
    getTranslations("quote"),
    getTranslations("status"),
    getTranslations("common"),
    getTranslations("paymentStatus"),
  ]);
  const ar = locale === "ar";
  const name = (x: { nameAr: string; nameEn: string }) => (ar ? x.nameAr : x.nameEn);
  const Back = ar ? ChevronRight : ChevronLeft;
  const quote = order.quote;
  const activeQuote = quote && quote.status === "active" && order.status === "quoted" ? quote : null;
  const anyAbove = !!quote?.items.some((i) => i.isAvailable && i.isAboveRange);
  const hoursLeft = activeQuote ? hoursUntil(activeQuote.expiresAt) : 0;
  const imageFor = (orderItemId: string | null) => order.items.find((i) => i.id === orderItemId)?.imagePath ?? null;
  const addr = order.addressSnapshot as Record<string, string | null>;

  return (
    <div className="container-page py-6 md:py-10">
      <Link href="/account/orders" className="inline-flex min-h-11 items-center gap-1 text-[15px] font-semibold text-primary hover:underline underline-offset-4">
        <Back className="h-4 w-4" aria-hidden="true" />
        {t("backToOrders")}
      </Link>

      <div className="mt-2 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-[26px] font-semibold leading-tight md:text-[32px]">
            {tq("title", { number: order.number })}
          </h1>
          <p className="mt-1 text-[14px] text-muted">{t("placedOn", { date: formatDateTime(order.createdAt, locale) })}</p>
        </div>
        <StatusBadge status={order.status} label={ts(order.status)} className="text-[14px]" />
      </div>

      {justSent && (
        <div className="mt-6 flex items-start gap-3 rounded-[14px] border border-success-fg/20 bg-success-bg p-4 text-success-fg" role="status">
          <CircleCheck className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
          <div>
            <p className="font-semibold">{t("requestSentTitle")}</p>
            <p className="mt-0.5 text-[15px]">{t("requestSentBody", { number: order.number })}</p>
          </div>
        </div>
      )}

      <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px] lg:gap-8">
        <div className="min-w-0 space-y-6">
          {quote && order.status !== "requested" && order.status !== "checking" ? (
            <section className="overflow-hidden rounded-[14px] border border-border bg-surface" aria-labelledby="quote-title">
              {/* Header strip */}
              <div className={cn("flex flex-wrap items-center justify-between gap-3 border-b border-border px-5 py-4 md:px-6", activeQuote ? "bg-primary-tint/60" : "bg-background")}>
                <div>
                  <h2 id="quote-title" className="text-[19px] font-semibold md:text-[21px]">
                    {activeQuote ? tq("ready") : order.status === "expired" ? tq("expiredTitle") : order.status === "declined" ? tq("declinedTitle") : tq("acceptedTitle")}
                  </h2>
                  {activeQuote && (
                    <p className="mt-0.5 flex items-center gap-1.5 text-[15px] text-ink/80">
                      <Clock3 className="h-4 w-4 text-primary" aria-hidden="true" />
                      {tq("validUntil", { date: formatDateTime(activeQuote.expiresAt, locale) })}
                    </p>
                  )}
                </div>
                {activeQuote && (
                  <span className={cn("rounded-full px-3 py-1 text-[13px] font-semibold", hoursLeft < 12 ? "bg-warning-bg text-warning-fg" : "bg-surface text-primary-deep")}>
                    {hoursLeft < 1 ? tq("minutesLeft") : tq("hoursLeft", { hours: Math.floor(hoursLeft) })}
                  </span>
                )}
              </div>

              {anyAbove && (
                <div className="mx-5 mt-5 flex items-start gap-2.5 rounded-[8px] bg-warning-bg px-4 py-3 text-[15px] font-medium text-warning-fg md:mx-6" role="note">
                  <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
                  {tq("aboveRange")}
                </div>
              )}

              <ul className="divide-y divide-border px-5 md:px-6">
                {quote.items.map((item) => (
                  <QuoteLine key={item.id} item={item} image={imageFor(item.orderItemId)} locale={locale} labels={{
                    estimatedEach: (range: string) => tq("estimatedEach", { range }),
                    unavailable: tq("unavailableItem"),
                    above: tq("aboveRangeBadge"),
                    within: tq("withinRange"),
                    below: tq("belowRange"),
                    substitute: tq("substitute"),
                    substituteFor: tq("substituteFor", { name: name(order.items.find((o) => o.id === item.orderItemId) ?? item) }),
                  }} />
                ))}
              </ul>

              {quote.customerNote && (
                <div className="mx-5 mb-5 flex gap-3 rounded-[8px] bg-background px-4 py-3 md:mx-6">
                  <MessageSquareText className="mt-0.5 h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
                  <div>
                    <p className="text-[13px] font-semibold text-muted">{tq("noteFromTeam")}</p>
                    <p className="text-[15px] text-ink" dir="auto">{quote.customerNote}</p>
                  </div>
                </div>
              )}

              <dl className="space-y-2 border-t border-border bg-background/60 px-5 py-5 text-[15px] md:px-6">
                <div className="flex justify-between gap-4">
                  <dt className="text-muted">{tq("subtotal")}</dt>
                  <dd className="tabular-nums">{formatPrice(quote.subtotal, locale)}</dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="text-muted">{tq("delivery")}</dt>
                  <dd className="tabular-nums">{formatPrice(quote.deliveryFee, locale)}</dd>
                </div>
                <div className="flex items-baseline justify-between gap-4 border-t border-border pt-3">
                  <dt className="text-[17px] font-semibold">{tq("total")}</dt>
                  <dd className="text-[24px] font-semibold tabular-nums text-primary-deep md:text-[26px]">{formatPrice(quote.total, locale)}</dd>
                </div>
                <div className="flex justify-between gap-4 text-[14px]">
                  <dt className="text-muted">{tq("payment")}</dt>
                  <dd>{tq("cashOnDelivery")}</dd>
                </div>
              </dl>

              <div className="border-t border-border px-5 py-5 md:px-6">
                {activeQuote ? (
                  <QuoteActions quoteId={activeQuote.id} termsLabel={tq("acceptTerms", { total: formatPrice(activeQuote.total, locale) })} />
                ) : order.status === "expired" ? (
                  <div className="space-y-3">
                    <p className="text-muted">{tq("expiredBody")}</p>
                    <RequoteButton orderId={order.id} />
                  </div>
                ) : order.status === "declined" ? (
                  <p className="text-muted">{t("declinedBody")}</p>
                ) : (
                  <FulfilmentNote status={order.status} labels={{ accepted: tq("acceptedBody"), preparing: t("preparingTitle"), shipped: t("shippedTitle"), delivered: t("deliveredTitle"), cancelled: t("cancelledTitle") }} />
                )}
              </div>
            </section>
          ) : (
            <section className="rounded-[14px] border border-border bg-surface" aria-labelledby="items-title">
              {(order.status === "requested" || order.status === "checking") && (
                <div className="flex items-start gap-3 border-b border-border bg-warning-bg/60 px-5 py-4 md:px-6">
                  <Clock3 className="mt-0.5 h-5 w-5 shrink-0 text-warning-fg" aria-hidden="true" />
                  <div>
                    <p className="font-semibold text-warning-fg">{t("waitingTitle")}</p>
                    <p className="text-[15px] text-ink/80">{t("waitingBody")}</p>
                  </div>
                </div>
              )}
              {order.status === "unavailable" && (
                <div className="border-b border-border bg-danger-bg px-5 py-4 text-danger-fg md:px-6">
                  <p className="font-semibold">{t("unavailableTitle")}</p>
                  <p className="text-[15px]">{t("unavailableBody")}</p>
                </div>
              )}
              {order.status === "cancelled" && (
                <div className="border-b border-border bg-neutral-bg px-5 py-4 md:px-6">
                  <p className="font-semibold text-neutral-fg">{t("cancelledTitle")}</p>
                  {order.cancelReason && <p className="text-[15px] text-ink/80">{order.cancelReason}</p>}
                </div>
              )}
              <h2 id="items-title" className="px-5 pt-5 text-[18px] font-semibold md:px-6">{t("requestedItems")}</h2>
              <ul className="divide-y divide-border px-5 md:px-6">
                {order.items.map((i) => (
                  <li key={i.id} className="flex items-center gap-4 py-4">
                    <Thumb path={i.imagePath} />
                    <div className="min-w-0 flex-1">
                      <p className="font-semibold">{name(i)}</p>
                      <p className="text-[14px] text-muted">
                        {formatNumber(i.quantity, locale)} × {formatPriceRange(i.priceMin, i.priceMax, locale)}
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
              <div className="flex flex-wrap items-end justify-between gap-4 border-t border-border px-5 py-5 md:px-6">
                <div>
                  <p className="text-[14px] text-muted">{t("estimatedTotal")}</p>
                  <p className="text-[20px] font-semibold tabular-nums">{formatPriceRange(order.estimateMin, order.estimateMax, locale)}</p>
                  <p className="text-[13px] text-muted">{t("excludingDelivery")} · {t("notFinal")}</p>
                </div>
                {(order.status === "requested" || order.status === "checking") && <CancelOrderButton orderId={order.id} />}
              </div>
            </section>
          )}
        </div>

        <aside className="space-y-4">
          <div className="rounded-[14px] border border-border bg-surface p-5">
            <h2 className="flex items-center gap-2 text-[16px] font-semibold">
              <MapPin className="h-[18px] w-[18px] text-primary" aria-hidden="true" />
              {t("deliveryAddress")}
            </h2>
            <address className="mt-2 text-[15px] not-italic leading-relaxed text-ink/90">
              <span className="block font-semibold" dir="auto">{addr.recipientName}</span>
              <span className="block" dir="auto">{addr.street}</span>
              <span className="block">
                {[addr.building && t("building", { building: addr.building }), addr.floor && t("floor", { floor: addr.floor }), addr.apartment && t("apartment", { apartment: addr.apartment })].filter(Boolean).join(ar ? "، " : ", ")}
              </span>
              <span className="block">
                <bdi>{addr.city}</bdi>
                {ar ? "، " : ", "}
                {ar ? addr.governorateAr : addr.governorateEn}
              </span>
              {addr.landmark && <span className="block text-muted" dir="auto">{addr.landmark}</span>}
            </address>
            {ctx.profile.phone && (
              <p className="mt-3 flex items-center gap-2 border-t border-border pt-3 text-[15px]">
                <Phone className="h-4 w-4 text-primary" aria-hidden="true" />
                <span dir="ltr">{formatEgyptianMobile(ctx.profile.phone)}</span>
              </p>
            )}
          </div>

          {order.customerNote && (
            <div className="rounded-[14px] border border-border bg-surface p-5">
              <h2 className="text-[16px] font-semibold">{t("yourNote")}</h2>
              <p className="mt-1.5 text-[15px] text-ink/90" dir="auto">{order.customerNote}</p>
            </div>
          )}

          <div className="rounded-[14px] border border-border bg-surface p-5">
            <h2 className="text-[16px] font-semibold">{t("timeline")}</h2>
            <ol className="relative mt-4 space-y-4 before:absolute before:inset-y-1.5 before:start-[7px] before:w-px before:bg-border">
              {[...order.events].reverse().map((e, i) => (
                <li key={e.createdAt + e.toStatus} className="relative flex gap-3 ps-0">
                  <span className={cn("relative z-10 mt-1 h-[15px] w-[15px] shrink-0 rounded-full border-2 border-surface", i === 0 ? "bg-primary" : "bg-border-input")} aria-hidden="true" />
                  <div>
                    <p className={cn("text-[15px]", i === 0 ? "font-semibold" : "text-ink/85")}>{ts(e.toStatus)}</p>
                    <p className="text-[13px] text-muted">{formatDateTime(e.createdAt, locale)}</p>
                  </div>
                </li>
              ))}
            </ol>
            <p className="mt-4 border-t border-border pt-3 text-[14px] text-muted">
              {t("paymentStatus")}: <span className="font-semibold text-ink">{tp(order.paymentStatus)}</span>
            </p>
          </div>

          <a href={whatsappHref(`${order.number}`)} target="_blank" rel="noopener noreferrer" className={buttonClasses("secondary", "md", "w-full")}>
            <WhatsAppIcon />
            {tc("whatsapp")}
          </a>
        </aside>
      </div>
    </div>
  );
}

function Thumb({ path }: { path: string | null }) {
  return (
    <span className="relative block h-16 w-16 shrink-0 overflow-hidden rounded-[8px] border border-border bg-[#F3F6FA] md:h-[72px] md:w-[72px]">
      <Image src={imageUrl(path)} alt="" fill sizes="72px" className="object-cover" unoptimized />
    </span>
  );
}

function QuoteLine({
  item,
  image,
  locale,
  labels,
}: {
  item: QuoteItemView;
  image: string | null;
  locale: Locale;
  labels: { estimatedEach: (r: string) => string; unavailable: string; above: string; within: string; below: string; substitute: string; substituteFor: string };
}) {
  const nm = locale === "ar" ? item.nameAr : item.nameEn;
  const hasEstimate = item.estimateMin != null && item.estimateMax != null;
  const position = !item.isAvailable || item.unitPrice == null || !hasEstimate ? null : item.unitPrice > item.estimateMax! ? "above" : item.unitPrice < item.estimateMin! ? "below" : "within";
  return (
    <li className={cn("flex gap-4 py-5", !item.isAvailable && "opacity-80")}>
      <Thumb path={image} />
      <div className="min-w-0 flex-1">
        {item.isSubstitute && (
          <p className="mb-1 text-[13px] font-semibold text-info-fg">
            {labels.substitute} · {labels.substituteFor}
          </p>
        )}
        <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
          <p className={cn("font-semibold", !item.isAvailable && "text-muted line-through decoration-1")}>{nm}</p>
          {item.isAvailable && item.unitPrice != null && (
            <p className="text-[17px] font-semibold tabular-nums">{formatPrice(item.unitPrice * item.quantity, locale)}</p>
          )}
        </div>
        {item.isAvailable && item.unitPrice != null ? (
          <>
            <p className="mt-0.5 text-[15px] tabular-nums text-ink/85">
              {formatNumber(item.quantity, locale)} × {formatPrice(item.unitPrice, locale)}
            </p>
            {hasEstimate && (
              <div className="mt-3 max-w-[420px]">
                <RangeBar min={item.estimateMin!} max={item.estimateMax!} confirmed={item.unitPrice} label={labels.estimatedEach(formatPriceRange(item.estimateMin!, item.estimateMax!, locale))} />
                <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px]">
                  <span className="text-muted">{labels.estimatedEach(formatPriceRange(item.estimateMin!, item.estimateMax!, locale))}</span>
                  {position && (
                    <span
                      className={cn(
                        "inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-semibold",
                        position === "above" ? "bg-warning-bg text-warning-fg" : "bg-success-bg text-success-fg",
                      )}
                    >
                      {position === "above" && <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />}
                      {labels[position]}
                    </span>
                  )}
                </div>
              </div>
            )}
          </>
        ) : (
          <p className="mt-1 flex items-center gap-1.5 text-[14px] font-medium text-danger-fg">
            <CircleX className="h-4 w-4" aria-hidden="true" />
            {labels.unavailable}
          </p>
        )}
      </div>
    </li>
  );
}

function FulfilmentNote({ status, labels }: { status: OrderView["status"]; labels: Record<string, string> }) {
  const Icon = status === "shipped" ? Truck : status === "delivered" ? PackageCheck : CircleCheck;
  const text = labels[status] ?? labels.accepted;
  return (
    <p className="flex items-center gap-2.5 font-medium text-success-fg">
      <Icon className="h-5 w-5" aria-hidden="true" />
      {text}
    </p>
  );
}

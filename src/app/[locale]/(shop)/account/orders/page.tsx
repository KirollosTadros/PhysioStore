import Image from "next/image";
import { redirect } from "next/navigation";
import { ChevronLeft, ChevronRight, ClipboardList } from "lucide-react";
import { setRequestLocale } from "next-intl/server";
import { getTranslations } from "@/i18n/translate-server";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { getSessionContext } from "@/lib/server/auth";
import { listOwnOrders } from "@/lib/server/orders";
import { StatusBadge } from "@/components/shop/status-badge";
import { buttonClasses } from "@/components/ui/button";
import { formatPrice, formatPriceRange } from "@/lib/money";
import { formatDate } from "@/lib/dates";
import { imageUrl } from "@/lib/images";
import type { OrderView } from "@/lib/types";
import { cn } from "@/lib/utils";
import { formatNumber } from "@/lib/digits";

export const metadata = { robots: { index: false } };

export default async function OrdersPage({ params }: PageProps<"/[locale]/account/orders">) {
  const { locale: l } = await params;
  const locale = l as Locale;
  setRequestLocale(locale);
  const ctx = await getSessionContext();
  if (!ctx) redirect(`/${locale}/sign-in`);
  const [orders, t, ta, ts] = await Promise.all([listOwnOrders(ctx), getTranslations("orders"), getTranslations("account"), getTranslations("status")]);
  const Chevron = locale === "ar" ? ChevronLeft : ChevronRight;

  return (
    <div className="container-page py-6 md:py-10">
      <h1 className="text-[28px] font-bold leading-tight text-ink md:text-[34px]">{t("title")}</h1>
      {orders.length === 0 ? (
        <div className="mt-6 max-w-lg rounded-[18px] border border-border bg-surface p-8 text-center">
          <span className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-primary-tint text-primary">
            <ClipboardList className="h-7 w-7" aria-hidden="true" />
          </span>
          <p className="mt-4 text-[17px] font-semibold text-ink">{t("empty")}</p>
          <Link href="/products" className={buttonClasses("primary", "lg", "mt-5")}>
            {ta("browse")}
          </Link>
        </div>
      ) : (
        <ul className="mt-6 grid gap-3">
          {orders.map((o) => (
            <li key={o.id}>
              <OrderRow order={o} locale={locale} Chevron={Chevron} labels={{
                order: ta("orderLabel", { number: o.number }),
                placed: ta("placedOn", { date: formatDate(o.createdAt, locale) }),
                items: ta("itemsCount", { count: o.items.reduce((n, i) => n + i.quantity, 0) }),
                status: ts(o.status),
                amountLabel: showsQuote(o) ? t("total") : t("estimate"),
                action: o.status === "quoted" ? t("actionNeeded") : o.status === "requested" || o.status === "checking" ? t("waiting") : null,
              }} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

const QUOTED = ["quoted", "accepted", "preparing", "shipped", "delivered"];
const showsQuote = (o: OrderView) => !!o.quote && QUOTED.includes(o.status);

function OrderRow({
  order: o,
  locale,
  Chevron,
  labels,
}: {
  order: OrderView;
  locale: Locale;
  Chevron: typeof ChevronLeft;
  labels: { order: string; placed: string; items: string; status: string; amountLabel: string; action: string | null };
}) {
  const amount = showsQuote(o) ? formatPrice(o.quote!.total, locale) : formatPriceRange(o.estimateMin, o.estimateMax, locale);
  const first = o.items[0];
  const extra = o.items.length - 1;
  const quoted = o.status === "quoted";
  return (
    <Link
      href={`/account/orders/${o.id}`}
      className={cn(
        "group flex items-center gap-4 rounded-[14px] border bg-surface p-4 transition-colors hover:border-primary md:p-5",
        quoted ? "border-accent/70 ring-1 ring-accent/40" : "border-border",
      )}
    >
      <span className="relative h-16 w-16 shrink-0 md:h-20 md:w-20">
        <span className="absolute inset-0 overflow-hidden rounded-[10px] border border-border bg-background">
          <Image src={imageUrl(first?.imagePath)} alt="" fill sizes="80px" className="object-cover" unoptimized={first?.imagePath?.endsWith(".svg")} />
        </span>
        {extra > 0 && (
          <span className="absolute -bottom-1.5 -end-1.5 grid h-7 min-w-7 place-items-center rounded-full border-2 border-surface bg-primary-deep px-1.5 text-[12px] font-bold text-white tabular-nums">
            <bdi dir="ltr">+{formatNumber(extra, locale)}</bdi>
          </span>
        )}
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <span className="text-[16px] font-bold text-ink">{labels.order}</span>
          <StatusBadge status={o.status} label={labels.status} />
        </div>
        <p className="mt-1 flex flex-col text-[14px] text-muted sm:flex-row sm:gap-x-1.5">
          <span className="whitespace-nowrap">{labels.placed}</span>
          <span aria-hidden="true" className="hidden sm:inline">
            ·
          </span>
          <span className="whitespace-nowrap">{labels.items}</span>
        </p>
        <p className="mt-1 text-[14px]">
          <span className="text-muted">{labels.amountLabel}: </span>
          <span className="font-semibold text-ink tabular-nums">{amount}</span>
        </p>
        {labels.action && <p className={cn("mt-1 text-[14px] font-semibold", quoted ? "text-[#9a5b00]" : "text-info-fg")}>{labels.action}</p>}
      </div>
      <Chevron className="h-5 w-5 shrink-0 text-muted transition-transform group-hover:text-primary" aria-hidden="true" />
    </Link>
  );
}

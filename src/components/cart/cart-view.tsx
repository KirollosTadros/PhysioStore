"use client";
import Image from "next/image";
import { ClipboardList, Info, PackageX, ShoppingBag, Trash2 } from "lucide-react";
import { useLocale } from "next-intl";
import { useTranslations } from "@/i18n/translate";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { buttonClasses } from "@/components/ui/button";
import { QuantityStepper } from "@/components/shop/quantity-stepper";
import { cart } from "@/lib/cart/store";
import { useCartProducts, type ResolvedLine } from "@/lib/cart/use-cart-products";
import { formatPriceRange } from "@/lib/money";
import { imageUrl } from "@/lib/images";
import { cn } from "@/lib/utils";
import { formatNumber } from "@/lib/digits";

export function CartView({ signedIn }: { signedIn: boolean }) {
  const t = useTranslations("cart");
  const tc = useTranslations("common");
  const locale = useLocale() as Locale;
  const { resolved, blocked, estimate, loading, error, empty, available } = useCartProducts();

  if (empty) {
    return (
      <div className="mx-auto max-w-lg rounded-[18px] border border-border bg-surface p-8 text-center md:p-12">
        <span className="mx-auto grid h-16 w-16 place-items-center rounded-full bg-primary-tint text-primary">
          <ShoppingBag className="h-8 w-8" aria-hidden="true" />
        </span>
        <p className="mt-5 text-[18px] font-semibold text-ink">{t("empty")}</p>
        <Link href="/products" className={buttonClasses("primary", "lg", "mt-6")}>
          {tc("allProducts")}
        </Link>
      </div>
    );
  }
  if (error) {
    return (
      <div role="alert" className="rounded-[14px] border border-danger-fg/30 bg-danger-bg p-6 text-danger-fg">
        <p className="font-semibold">{tc("errorTitle")}</p>
        <p className="mt-1">{tc("errorBody")}</p>
      </div>
    );
  }

  const count = available.reduce((n, r) => n + r.line.quantity, 0);
  const range = estimate.max > 0 ? formatPriceRange(estimate.min, estimate.max, locale) : "—";
  const canContinue = !loading && blocked.length === 0 && available.length > 0;
  const cta = (
    <Link
      href="/checkout"
      aria-disabled={!canContinue}
      onClick={(e) => !canContinue && e.preventDefault()}
      className={buttonClasses("primary", "lg", cn("w-full", !canContinue && "pointer-events-none opacity-50"))}
    >
      <ClipboardList className="h-5 w-5" aria-hidden="true" />
      {signedIn ? t("checkout") : t("signInToRequest")}
    </Link>
  );

  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_360px] lg:gap-10">
      <section aria-labelledby="cart-items-title">
        <h2 id="cart-items-title" className="sr-only">
          {t("itemsTitle")}
        </h2>
        {loading ? (
          <ul aria-busy="true" aria-label={t("loading")} className="space-y-3">
            {[0, 1].map((i) => (
              <li key={i} className="h-[132px] animate-pulse rounded-[14px] border border-border bg-surface" />
            ))}
          </ul>
        ) : (
          <>
            {blocked.length > 0 && (
              <div role="alert" className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-[12px] bg-warning-bg px-4 py-3 text-warning-fg">
                <p className="flex items-center gap-2 font-medium">
                  <PackageX className="h-5 w-5 shrink-0" aria-hidden="true" />
                  {t("unavailableItem")}
                </p>
                <button type="button" onClick={() => blocked.forEach((b) => cart.remove(b.line.productId))} className="min-h-10 rounded-full px-3 font-semibold underline underline-offset-4">
                  {t("removeAll")}
                </button>
              </div>
            )}
            <ul className="divide-y divide-border overflow-hidden rounded-[14px] border border-border bg-surface">
              {resolved.map((r) => (
                <CartRow key={r.line.productId} r={r} locale={locale} />
              ))}
            </ul>
          </>
        )}
        <Link href="/products" className="mt-4 inline-flex min-h-11 items-center font-semibold text-primary underline-offset-4 hover:underline">
          {t("continueShopping")}
        </Link>
      </section>

      <aside className="lg:sticky lg:top-[140px] lg:self-start">
        <section aria-labelledby="cart-summary-title" className="rounded-[16px] border border-border bg-surface p-5">
          <h2 id="cart-summary-title" className="text-[18px] font-semibold">
            {t("summary")}
          </h2>
          <dl className="mt-4">
            <div className="flex items-baseline justify-between gap-3">
              <dt className="text-muted">{t("items", { count })}</dt>
            </div>
            <div className="mt-3 border-t border-border pt-3">
              <dt className="text-[14px] font-medium text-muted">{t("estimatedTotal")}</dt>
              <dd className="mt-0.5 text-[24px] font-semibold leading-tight text-primary-deep tabular-nums" aria-live="polite">
                {loading ? <span className="inline-block h-7 w-40 animate-pulse rounded bg-neutral-bg align-middle" /> : range}
              </dd>
            </div>
          </dl>
          <p className="mt-2 flex items-start gap-2 text-[14px] text-muted">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
            {t("excludingDelivery")}
          </p>
          <div className="mt-5 hidden lg:block">{cta}</div>
        </section>
        <section aria-labelledby="next-steps-title" className="mt-4 rounded-[16px] border border-border bg-primary-tint/40 p-5">
          <h2 id="next-steps-title" className="text-[16px] font-semibold">
            {t("howItWorks")}
          </h2>
          <ol className="mt-3 space-y-3">
            {(["step1", "step2", "step3"] as const).map((s, i) => (
              <li key={s} className="flex gap-3 text-[15px]">
                <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-primary text-[14px] font-semibold text-white">{formatNumber(i + 1, locale)}</span>
                <span className="pt-0.5">{t(s)}</span>
              </li>
            ))}
          </ol>
        </section>
      </aside>

      {/* Phone: estimate and button stay in reach */}
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-surface px-4 py-3 shadow-[0_-8px_24px_-16px_rgb(0_0_0/0.3)] lg:hidden">
        <div className="mb-2 flex items-baseline justify-between gap-3">
          <span className="text-[14px] text-muted">{t("estimatedTotal")}</span>
          <span className="text-[17px] font-semibold text-primary-deep tabular-nums">{loading ? "…" : range}</span>
        </div>
        {cta}
      </div>
    </div>
  );
}

function CartRow({ r, locale }: { r: ResolvedLine; locale: Locale }) {
  const t = useTranslations("cart");
  const p = r.product;
  const ar = locale === "ar";
  if (!p) {
    return (
      <li className="flex items-center justify-between gap-3 bg-warning-bg/40 p-4">
        <p className="text-[15px] text-ink" dir="ltr">
          {r.line.slug}
          <span className="ms-2 rounded-full bg-warning-bg px-2 py-0.5 text-[13px] font-semibold text-warning-fg">{t("unavailableBadge")}</span>
        </p>
        <RemoveButton id={r.line.productId} name={r.line.slug} />
      </li>
    );
  }
  const name = ar ? p.nameAr : p.nameEn;
  const unavailable = p.availability === "unavailable";
  return (
    <li className={cn("grid grid-cols-[84px_1fr] gap-x-4 gap-y-3 p-4 sm:grid-cols-[104px_1fr_auto]", unavailable && "bg-warning-bg/30")}>
      <Link href={`/products/${p.slug}`} className="relative block aspect-square overflow-hidden rounded-[12px] border border-border bg-[#F3F6FA]" tabIndex={-1} aria-hidden="true">
        <Image src={imageUrl(p.image?.path)} alt="" fill sizes="104px" className="object-cover" unoptimized={p.image?.path?.endsWith(".svg")} />
      </Link>
      <div className="min-w-0">
        {p.brand && <p className="text-[13px] font-medium text-muted">{p.brand.name}</p>}
        <h3 className="text-[16px] font-semibold leading-snug">
          <Link href={`/products/${p.slug}`} className="hover:text-primary">
            {name}
          </Link>
        </h3>
        <p className="mt-1 text-[14px] text-muted tabular-nums">{t("each", { range: formatPriceRange(p.priceMin, p.priceMax, locale) })}</p>
        {unavailable && <p className="mt-1 text-[14px] font-semibold text-warning-fg">{t("unavailableItem")}</p>}
      </div>
      <div className="col-span-2 flex items-center justify-between gap-3 sm:col-span-1 sm:col-start-3 sm:row-start-1 sm:flex-col sm:items-end sm:justify-between">
        <QuantityStepper size="sm" value={r.line.quantity} onChange={(q) => cart.setQuantity(p.id, q)} label={`${name}`} />
        <div className="flex items-center gap-3">
          <span className="whitespace-nowrap text-[14px] font-semibold tabular-nums text-primary-deep sm:text-[15px]">
            {formatPriceRange(p.priceMin * r.line.quantity, p.priceMax * r.line.quantity, locale)}
          </span>
          <RemoveButton id={p.id} name={name} />
        </div>
      </div>
    </li>
  );
}

function RemoveButton({ id, name }: { id: string; name: string }) {
  const t = useTranslations("cart");
  return (
    <button type="button" onClick={() => cart.remove(id)} className="grid h-10 w-10 place-items-center rounded-full text-muted hover:bg-danger-bg hover:text-danger-fg" aria-label={t("removeItem", { name })}>
      <Trash2 className="h-[18px] w-[18px]" aria-hidden="true" />
    </button>
  );
}

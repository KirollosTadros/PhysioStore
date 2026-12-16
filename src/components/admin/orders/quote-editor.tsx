"use client";
import { useMemo, useState } from "react";
import { AlertTriangle, History, Send } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useRouter } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { FormAlert, inputClasses } from "@/components/ui/field";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { api } from "@/components/account/api";
import { formatPrice, formatPriceRange, parseEgpToPiasters, formatAmount } from "@/lib/money";
import type { StaffOrderDetail } from "@/lib/server/admin-orders";
import { cn } from "@/lib/utils";

interface Line {
  orderItemId: string;
  isAvailable: boolean;
  unitPrice: string;
  providerId: string;
  unitCost: string;
}

/**
 * QUO-1..4: staff price every requested item, mark unavailable ones, record
 * the provider and cost (private), and send. The server recomputes totals.
 */
export function QuoteEditor({
  order,
  providers,
  defaultDeliveryFee,
  defaultHours,
}: {
  order: StaffOrderDetail;
  providers: { id: string; name: string }[];
  defaultDeliveryFee: number;
  defaultHours: number;
}) {
  const t = useTranslations("admin.quote");
  const locale = useLocale() as "ar" | "en";
  const router = useRouter();
  const last = order.quotes[0];
  const [lines, setLines] = useState<Line[]>(() =>
    order.items.map((i) => {
      const prev = last?.items.find((q) => q.orderItemId === i.id && !q.isSubstitute);
      const preferred = i.productId ? order.sourcing[i.productId]?.providers[0] : undefined;
      return {
        orderItemId: i.id,
        isAvailable: prev ? prev.isAvailable : true,
        unitPrice: prev?.unitPrice ? formatAmount(prev.unitPrice).replace(/,/g, "") : "",
        providerId: prev?.providerId ?? preferred?.id ?? "",
        unitCost: prev?.unitCost != null ? formatAmount(prev.unitCost).replace(/,/g, "") : preferred?.lastCost != null ? formatAmount(preferred.lastCost).replace(/,/g, "") : "",
      };
    }),
  );
  const [fee, setFee] = useState(formatAmount(last?.deliveryFee ?? defaultDeliveryFee).replace(/,/g, ""));
  const [hours, setHours] = useState(String(defaultHours));
  const [note, setNote] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const set = (idx: number, patch: Partial<Line>) => setLines((ls) => ls.map((l, i) => (i === idx ? { ...l, ...patch } : l)));

  const summary = useMemo(() => {
    let subtotal = 0;
    let cost = 0;
    let costKnown = true;
    let pricesKnown = true;
    let above = 0;
    lines.forEach((l, i) => {
      if (!l.isAvailable) return;
      const parsed = parseEgpToPiasters(l.unitPrice);
      if (!parsed) pricesKnown = false;
      const p = parsed ?? 0;
      const item = order.items[i];
      subtotal += p * item.quantity;
      const c = parseEgpToPiasters(l.unitCost);
      if (c == null) costKnown = false;
      else cost += c * item.quantity;
      if (p > item.priceMax) above++;
    });
    const deliveryFee = parseEgpToPiasters(fee) ?? 0;
    return { subtotal, deliveryFee, total: subtotal + deliveryFee, margin: costKnown && pricesKnown ? subtotal - cost : null, above, anyAvailable: lines.some((l) => l.isAvailable) };
  }, [lines, fee, order.items]);

  function validate() {
    const e: Record<string, string> = {};
    lines.forEach((l, i) => {
      if (l.isAvailable) {
        const p = parseEgpToPiasters(l.unitPrice);
        if (!p || p <= 0) e[`price-${i}`] = t("priceRequired");
      }
      if (l.unitCost && parseEgpToPiasters(l.unitCost) == null) e[`cost-${i}`] = t("invalidAmount");
    });
    if (parseEgpToPiasters(fee) == null) e.fee = t("invalidAmount");
    const h = Number(hours);
    if (!Number.isInteger(h) || h < 1 || h > 336) e.hours = t("hoursRange");
    if (!summary.anyAvailable) e.form = t("noneAvailable");
    setErrors(e);
    return Object.keys(e).length === 0;
  }

  async function send() {
    setFormError(null);
    setBusy(true);
    const r = await api(`/api/v1/admin/orders/${order.id}/quote`, "POST", {
      items: lines.map((l) => ({
        orderItemId: l.orderItemId,
        isAvailable: l.isAvailable,
        unitPrice: l.isAvailable ? parseEgpToPiasters(l.unitPrice) : null,
        providerId: l.providerId || null,
        unitCost: l.unitCost ? parseEgpToPiasters(l.unitCost) : null,
      })),
      deliveryFee: parseEgpToPiasters(fee) ?? 0,
      expiresInHours: Number(hours),
      customerNote: note.trim() || null,
    });
    setBusy(false);
    if (!r.ok) {
      setFormError(r.code === "INVALID_STATUS" ? t("statusChanged") : r.code === "FORBIDDEN" || r.code === "MFA_REQUIRED" ? t("forbidden") : t("sendFailed"));
      router.refresh();
      return;
    }
    router.refresh();
  }

  const field = cn(inputClasses, "h-11 tabular-nums");

  return (
    <div className="space-y-5">
      {(formError || errors.form) && <FormAlert>{formError ?? errors.form}</FormAlert>}
      <ol className="space-y-4">
        {order.items.map((item, i) => {
          const l = lines[i];
          const src = item.productId ? order.sourcing[item.productId] : undefined;
          const price = parseEgpToPiasters(l.unitPrice);
          const above = l.isAvailable && price != null && price > item.priceMax;
          return (
            <li key={item.id} className={cn("rounded-[12px] border p-4", l.isAvailable ? "border-border bg-surface" : "border-dashed border-border-input bg-neutral-bg/60")}>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-semibold text-ink">
                    {locale === "ar" ? item.nameAr : item.nameEn} <span className="text-muted">× {item.quantity}</span>
                  </p>
                  <p className="mt-1 text-[13px] text-muted">
                    {t("estimate")}: <span className="font-semibold text-ink">{formatPriceRange(item.priceMin, item.priceMax, locale)}</span> {t("each")}
                  </p>
                </div>
                <label className="inline-flex min-h-11 cursor-pointer items-center gap-2 text-[14px] font-semibold text-ink">
                  <input type="checkbox" className="h-5 w-5 accent-[var(--color-primary)]" checked={l.isAvailable} onChange={(e) => set(i, { isAvailable: e.target.checked })} />
                  {t("available")}
                </label>
              </div>

              {l.isAvailable && (
                <div className="mt-3 grid gap-3 sm:grid-cols-3">
                  <label className="block">
                    <span className="mb-1 block text-[13px] font-semibold text-ink">{t("unitPrice")}</span>
                    <input inputMode="decimal" className={field} value={l.unitPrice} onChange={(e) => set(i, { unitPrice: e.target.value })} aria-invalid={!!errors[`price-${i}`]} aria-label={`${t("unitPrice")} — ${item.nameEn}`} />
                    {errors[`price-${i}`] && <span className="mt-1 block text-[13px] font-medium text-danger-fg">{errors[`price-${i}`]}</span>}
                  </label>
                  <label className="block">
                    <span className="mb-1 block text-[13px] font-semibold text-ink">{t("provider")}</span>
                    <select className={cn(inputClasses, "h-11")} value={l.providerId} onChange={(e) => {
                      const pv = src?.providers.find((p) => p.id === e.target.value);
                      set(i, { providerId: e.target.value, ...(pv?.lastCost != null && !l.unitCost ? { unitCost: formatAmount(pv.lastCost).replace(/,/g, "") } : {}) });
                    }}>
                      <option value="">{t("noProvider")}</option>
                      {providers.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="block">
                    <span className="mb-1 block text-[13px] font-semibold text-ink">{t("unitCost")}</span>
                    <input inputMode="decimal" className={field} value={l.unitCost} onChange={(e) => set(i, { unitCost: e.target.value })} aria-invalid={!!errors[`cost-${i}`]} aria-label={`${t("unitCost")} — ${item.nameEn}`} />
                    {errors[`cost-${i}`] && <span className="mt-1 block text-[13px] font-medium text-danger-fg">{errors[`cost-${i}`]}</span>}
                  </label>
                </div>
              )}
              {above && (
                <p className="mt-2 flex items-center gap-1.5 text-[13px] font-semibold text-warning-fg">
                  <AlertTriangle className="h-4 w-4" aria-hidden="true" />
                  {t("aboveRange")}
                </p>
              )}

              {src && (src.providers.length > 0 || src.history.length > 0) && (
                <details className="mt-3 text-[13px]">
                  <summary className="inline-flex min-h-9 cursor-pointer items-center gap-1.5 font-semibold text-primary">
                    <History className="h-4 w-4" aria-hidden="true" />
                    {t("sourcing")}
                  </summary>
                  <div className="mt-2 grid gap-3 sm:grid-cols-2">
                    <div>
                      <p className="mb-1 font-semibold text-ink">{t("providersLastCost")}</p>
                      <ul className="space-y-1 text-muted">
                        {src.providers.map((p) => (
                          <li key={p.id} className="flex justify-between gap-2">
                            <span>
                              {p.name}
                              {p.isPreferred && <span className="ms-1 text-[12px] font-semibold text-primary">★</span>}
                            </span>
                            <span className="tabular-nums text-ink">{p.lastCost != null ? formatPrice(p.lastCost, locale) : "—"}</span>
                          </li>
                        ))}
                        {src.providers.length === 0 && <li>—</li>}
                      </ul>
                    </div>
                    <div>
                      <p className="mb-1 font-semibold text-ink">{t("previousPrices")}</p>
                      <ul className="space-y-1 text-muted">
                        {src.history.slice(0, 5).map((h, k) => (
                          <li key={k} className="flex justify-between gap-2">
                            <span>
                              {h.orderNumber} · {t(`quoteStatus.${h.status}`)}
                            </span>
                            <span className="tabular-nums text-ink">{formatPrice(h.unitPrice, locale)}</span>
                          </li>
                        ))}
                        {src.history.length === 0 && <li>—</li>}
                      </ul>
                    </div>
                  </div>
                </details>
              )}
            </li>
          );
        })}
      </ol>

      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block">
          <span className="mb-1 block text-[13px] font-semibold text-ink">{t("deliveryFee")}</span>
          <input inputMode="decimal" className={field} value={fee} onChange={(e) => setFee(e.target.value)} aria-invalid={!!errors.fee} />
          {errors.fee && <span className="mt-1 block text-[13px] font-medium text-danger-fg">{errors.fee}</span>}
        </label>
        <label className="block">
          <span className="mb-1 block text-[13px] font-semibold text-ink">{t("validFor")}</span>
          <input inputMode="numeric" className={field} value={hours} onChange={(e) => setHours(e.target.value)} aria-invalid={!!errors.hours} />
          {errors.hours && <span className="mt-1 block text-[13px] font-medium text-danger-fg">{errors.hours}</span>}
        </label>
        <label className="block sm:col-span-2">
          <span className="mb-1 block text-[13px] font-semibold text-ink">{t("noteToCustomer")}</span>
          <textarea className={cn(inputClasses, "min-h-20 py-2.5")} value={note} maxLength={1000} onChange={(e) => setNote(e.target.value)} />
        </label>
      </div>

      <dl className="grid gap-1.5 rounded-[12px] bg-primary-tint/60 p-4 text-[14px]">
        <div className="flex justify-between"><dt className="text-muted">{t("subtotal")}</dt><dd className="font-semibold tabular-nums">{formatPrice(summary.subtotal, locale)}</dd></div>
        <div className="flex justify-between"><dt className="text-muted">{t("deliveryFee")}</dt><dd className="font-semibold tabular-nums">{formatPrice(summary.deliveryFee, locale)}</dd></div>
        <div className="flex justify-between text-[16px]"><dt className="font-semibold">{t("total")}</dt><dd className="font-bold tabular-nums">{formatPrice(summary.total, locale)}</dd></div>
        <div className="flex justify-between border-t border-border pt-1.5"><dt className="text-muted">{t("margin")}</dt><dd className="tabular-nums">{summary.margin != null ? formatPrice(summary.margin, locale) : "—"}</dd></div>
      </dl>

      <ConfirmDialog
        title={last ? t("confirmRequoteTitle") : t("confirmTitle")}
        body={t("confirmBody", { total: formatPrice(summary.total, locale), hours })}
        confirmLabel={t("send")}
        cancelLabel={t("cancel")}
        onConfirm={send}
        trigger={(open) => (
          <Button size="lg" className="w-full sm:w-auto" disabled={busy} onClick={() => validate() && open()}>
            <Send className="h-4 w-4" aria-hidden="true" />
            {last ? t("sendNewVersion") : t("send")}
          </Button>
        )}
      />
      {summary.above > 0 && <p className="text-[13px] text-muted">{t("aboveRangeNote")}</p>}
    </div>
  );
}

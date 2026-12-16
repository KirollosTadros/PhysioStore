"use client";
import { useEffect, useState } from "react";
import Image from "next/image";
import { CircleCheck, MapPin, Plus, ShieldCheck, ShoppingBag } from "lucide-react";
import { useLocale } from "next-intl";
import { useTranslations } from "@/i18n/translate";
import { Link, useRouter } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { Button, buttonClasses } from "@/components/ui/button";
import { FormAlert, TextAreaField } from "@/components/ui/field";
import { api } from "@/components/account/api";
import { AddressFields, addressPayload, emptyAddress, validateAddress, type AddressValues } from "@/components/account/address-fields";
import { addressLines } from "@/components/account/address-summary";
import { cart } from "@/lib/cart/store";
import { useCartProducts } from "@/lib/cart/use-cart-products";
import { formatPrice, formatPriceRange } from "@/lib/money";
import { imageUrl } from "@/lib/images";
import type { Governorate } from "@/lib/types";
import { cn } from "@/lib/utils";
import { formatNumber } from "@/lib/digits";

export interface CheckoutAddress {
  id: string;
  recipientName: string | null;
  governorateId: number;
  city: string;
  street: string;
  building: string;
  floor: string | null;
  apartment: string | null;
  landmark: string | null;
  isDefault: boolean;
}

const KEY_STORE = "physio.checkout.v1";

/**
 * One key per distinct request: a retry or double tap of the same request
 * reuses it, so the server returns the first order instead of a second one.
 */
function idempotencyKeyFor(signature: string): string {
  try {
    const saved = JSON.parse(sessionStorage.getItem(KEY_STORE) ?? "null") as { sig: string; key: string } | null;
    if (saved?.sig === signature) return saved.key;
    const key = crypto.randomUUID();
    sessionStorage.setItem(KEY_STORE, JSON.stringify({ sig: signature, key }));
    return key;
  } catch {
    return crypto.randomUUID();
  }
}

export function CheckoutForm({ addresses: initialAddresses, governorates }: { addresses: CheckoutAddress[]; governorates: Governorate[] }) {
  const t = useTranslations("checkout");
  const tc = useTranslations("cart");
  const ta = useTranslations("addresses");
  const tacc = useTranslations("account");
  const tcommon = useTranslations("common");
  const locale = useLocale() as Locale;
  const router = useRouter();
  const { available, blocked, estimate, loading, error, empty } = useCartProducts();
  const [addresses, setAddresses] = useState(initialAddresses);
  const [addressId, setAddressId] = useState(initialAddresses.find((a) => a.isDefault)?.id ?? initialAddresses[0]?.id ?? "");
  const [adding, setAdding] = useState(initialAddresses.length === 0);
  const [draft, setDraft] = useState<AddressValues>(emptyAddress);
  const [draftErrors, setDraftErrors] = useState<Record<string, string>>({});
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [placed, setPlaced] = useState(false);

  useEffect(() => {
    if (placed) return;
    if (!busy) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [busy, placed]);

  const labels = { building: ta("building"), floor: ta("floor"), apartment: ta("apartment") };
  const selected = addresses.find((a) => a.id === addressId);
  const gov = selected ? governorates.find((g) => g.id === selected.governorateId) : undefined;
  const fee = gov?.deliveryFee ?? null;
  const count = available.reduce((n, r) => n + r.line.quantity, 0);

  if (placed) {
    return (
      <p role="status" className="py-16 text-center text-[17px] font-semibold text-ink">
        {t("sending")}
      </p>
    );
  }
  if (empty) {
    return (
      <div className="mx-auto max-w-lg rounded-[18px] border border-border bg-surface p-8 text-center">
        <span className="mx-auto grid h-16 w-16 place-items-center rounded-full bg-primary-tint text-primary">
          <ShoppingBag className="h-8 w-8" aria-hidden="true" />
        </span>
        <p className="mt-5 text-[18px] font-semibold text-ink">{t("emptyTitle")}</p>
        <Link href="/products" className={buttonClasses("primary", "lg", "mt-6")}>
          {tcommon("allProducts")}
        </Link>
      </div>
    );
  }

  async function saveDraftAddress() {
    const errs = validateAddress(draft, tcommon("required")) as Record<string, string>;
    setDraftErrors(errs);
    if (Object.keys(errs).length) {
      document.getElementById(`co-${Object.keys(errs)[0]}`)?.focus();
      return;
    }
    setBusy(true);
    const r = await api<CheckoutAddress>("/api/v1/me/addresses", "POST", { ...addressPayload(draft), isDefault: addresses.length === 0 });
    setBusy(false);
    if (!r.ok || !r.data) {
      const f: Record<string, string> = {};
      for (const k of Object.keys(r.fields ?? {})) if (k !== "_") f[k] = tcommon("required");
      setDraftErrors(f);
      setFormError(r.fields?._ === "too_many_addresses" ? ta("limit") : Object.keys(f).length ? null : tcommon("errorBody"));
      return;
    }
    setAddresses((list) => [...list, r.data!]);
    setAddressId(r.data.id);
    setDraft(emptyAddress);
    setAdding(false);
    setFormError(null);
  }

  async function submit() {
    setFormError(null);
    if (!addressId) {
      setAdding(true);
      return;
    }
    const payload = {
      addressId,
      items: available.map((r) => ({ productId: r.line.productId, quantity: r.line.quantity })),
      customerNote: note.trim() || null,
    };
    const key = idempotencyKeyFor(JSON.stringify(payload));
    setBusy(true);
    const r = await api<{ id: string; number: string }>("/api/v1/orders", "POST", payload, { "Idempotency-Key": key });
    if (r.ok && r.data) {
      setPlaced(true);
      cart.clear();
      try {
        sessionStorage.removeItem(KEY_STORE);
      } catch {}
      router.replace(`/account/orders/${r.data.id}?sent=1`);
      router.refresh();
      return;
    }
    setBusy(false);
    if (r.code === "PRODUCT_UNAVAILABLE") setFormError(t("productUnavailable"));
    else if (r.code === "RATE_LIMITED") setFormError(t("rateLimited"));
    else if (r.code === "PROFILE_INCOMPLETE" || r.code === "EMAIL_NOT_VERIFIED") {
      router.push(`/account/complete-profile?next=${encodeURIComponent(`/${locale}/checkout`)}`);
    } else setFormError(t("genericError"));
  }

  const canSubmit = !busy && !loading && !error && blocked.length === 0 && available.length > 0 && !!addressId && !adding;
  const submitButton = (
    <Button size="lg" className="w-full whitespace-nowrap" disabled={!canSubmit} onClick={submit}>
      {busy ? t("sending") : t("submit")}
    </Button>
  );

  return (
    <div className="grid gap-8 pb-28 lg:grid-cols-[minmax(0,1fr)_380px] lg:gap-10 lg:pb-0">
      <div className="space-y-6">
        {formError && <FormAlert>{formError}</FormAlert>}
        {blocked.length > 0 && (
          <FormAlert tone="warning">
            {t("productUnavailable")}{" "}
            <Link href="/cart" className="font-semibold underline underline-offset-4">
              {t("edit")}
            </Link>
          </FormAlert>
        )}

        <section aria-labelledby="co-address-title" className="rounded-[14px] border border-border bg-surface p-5 md:p-6">
          <h2 id="co-address-title" className="flex items-center gap-2 text-[18px] font-bold text-ink">
            <MapPin className="h-5 w-5 text-primary" aria-hidden="true" />
            {t("address")}
          </h2>
          {addresses.length > 0 && (
            <fieldset className="mt-4">
              <legend className="sr-only">{t("address")}</legend>
              <div className="grid gap-3">
                {addresses.map((a) => {
                  const lines = addressLines(a, governorates, locale, labels);
                  const checked = a.id === addressId;
                  return (
                    <label
                      key={a.id}
                      className={cn(
                        "flex cursor-pointer gap-3 rounded-[10px] border p-4 transition-colors",
                        checked ? "border-primary bg-primary-tint/60 ring-1 ring-primary" : "border-border-input hover:border-primary/60",
                      )}
                    >
                      <input type="radio" name="address" value={a.id} checked={checked} onChange={() => setAddressId(a.id)} className="mt-1 h-5 w-5 shrink-0 accent-[var(--color-primary)]" />
                      <span className="min-w-0 text-[15px] leading-relaxed">
                        <span className="block font-semibold text-ink">{lines.line1}</span>
                        <span className="block text-muted">{lines.line2}</span>
                        {a.recipientName && <span className="block text-muted">{a.recipientName}</span>}
                        {a.isDefault && <span className="mt-1 inline-block rounded-full bg-neutral-bg px-2 py-0.5 text-[12px] font-semibold text-neutral-fg">{ta("default")}</span>}
                      </span>
                    </label>
                  );
                })}
              </div>
            </fieldset>
          )}
          {adding ? (
            <div className="mt-5 space-y-4 border-t border-border pt-5">
              <h3 className="text-[16px] font-semibold text-ink">{ta("newTitle")}</h3>
              <AddressFields value={draft} onChange={setDraft} errors={draftErrors} governorates={governorates} locale={locale} idPrefix="co" />
              <div className="flex flex-wrap gap-3">
                <Button onClick={saveDraftAddress} disabled={busy}>
                  {ta("saveAddress")}
                </Button>
                {addresses.length > 0 && (
                  <Button variant="ghost" onClick={() => setAdding(false)}>
                    {tcommon("cancel")}
                  </Button>
                )}
              </div>
            </div>
          ) : (
            addresses.length < 10 && (
              <Button variant="ghost" className="mt-3 -ms-3" onClick={() => setAdding(true)}>
                <Plus className="h-4 w-4" aria-hidden="true" />
                {t("addAddress")}
              </Button>
            )
          )}
        </section>

        <section className="rounded-[14px] border border-border bg-surface p-5 md:p-6">
          <TextAreaField label={t("note")} optionalLabel={tcommon("optional")} hint={t("noteHint")} value={note} onChange={(e) => setNote(e.target.value)} maxLength={1000} rows={3} />
        </section>
      </div>

      <aside aria-labelledby="co-summary-title" className="lg:sticky lg:top-24 lg:self-start">
        <div className="rounded-[14px] border border-border bg-surface p-5 md:p-6">
          <div className="flex items-baseline justify-between gap-3">
            <h2 id="co-summary-title" className="text-[18px] font-bold text-ink">
              {t("items")}
            </h2>
            <Link href="/cart" className="text-[14px] font-semibold text-primary underline-offset-4 hover:underline">
              {t("edit")}
            </Link>
          </div>
          {loading ? (
            <p className="mt-4 text-muted">{tc("loading")}</p>
          ) : (
            <ul className="mt-4 divide-y divide-border">
              {available.map(({ line, product }) => (
                <li key={line.productId} className="flex items-center gap-3 py-3">
                  <span className="relative h-14 w-14 shrink-0 overflow-hidden rounded-[8px] border border-border bg-background">
                    <Image src={imageUrl(product!.image?.path)} alt="" fill sizes="56px" className="object-cover" unoptimized={product!.image?.path?.endsWith(".svg")} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="line-clamp-2 text-[14px] font-semibold leading-snug text-ink">{locale === "ar" ? product!.nameAr : product!.nameEn}</span>
                    <span className="mt-0.5 block text-[13px] text-muted">
                      × {formatNumber(line.quantity, locale)} · <span dir="ltr">{formatPriceRange(product!.priceMin * line.quantity, product!.priceMax * line.quantity, locale)}</span>
                    </span>
                  </span>
                </li>
              ))}
            </ul>
          )}
          <dl className="mt-3 space-y-2 border-t border-border pt-4 text-[15px]">
            <div className="flex justify-between gap-3">
              <dt className="text-muted">{tc("items", { count })}</dt>
              <dd className="font-semibold text-ink tabular-nums">{estimate.max > 0 ? formatPriceRange(estimate.min, estimate.max, locale) : "—"}</dd>
            </div>
            {gov && fee !== null && (
              <div className="flex justify-between gap-3">
                <dt className="text-muted">{t("deliveryFee", { governorate: locale === "ar" ? gov.nameAr : gov.nameEn })}</dt>
                <dd className="font-semibold text-ink tabular-nums">{formatPrice(fee, locale)}</dd>
              </div>
            )}
          </dl>
          {gov && fee !== null && estimate.max > 0 && (
            <div className="mt-3 rounded-[10px] bg-primary-tint/70 p-4">
              <p className="text-[14px] font-semibold text-primary-deep">{t("estimate")}</p>
              <p className="mt-0.5 text-[22px] font-bold text-ink tabular-nums">{formatPriceRange(estimate.min + fee, estimate.max + fee, locale)}</p>
              <p className="mt-1 text-[13px] text-muted">{t("deliveryFeeNote")}</p>
            </div>
          )}
          <div className="mt-5 hidden lg:block">{submitButton}</div>
          {adding && (
            <p role="status" className="mt-2 text-[14px] font-medium text-[#9a5b00]">
              {t("saveAddressFirst")}
            </p>
          )}
          <p className="mt-3 flex items-start gap-2 text-[14px] text-muted">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-success-fg" aria-hidden="true" />
            {t("notPayment")} {tacc("waitingBody")}
          </p>
        </div>
        <ol className="mt-4 space-y-2 px-1 text-[14px] text-muted">
          {(["step1", "step2", "step3"] as const).map((s) => (
            <li key={s} className="flex gap-2">
              <CircleCheck className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
              {tc(s)}
            </li>
          ))}
        </ol>
      </aside>

      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-surface/95 p-3 shadow-[0_-6px_20px_rgba(0,0,0,0.06)] backdrop-blur lg:hidden">
        <div className="container-page flex items-center gap-3">
          <div className="min-w-0 flex-1">
            <p className="text-[12px] text-muted">{t("estimate")}</p>
            <p className="text-[14px] font-bold leading-tight text-ink tabular-nums">
              {estimate.max > 0 ? formatPriceRange(estimate.min + (fee ?? 0), estimate.max + (fee ?? 0), locale) : "—"}
            </p>
          </div>
          <div className="shrink-0 [&>button]:px-5">{submitButton}</div>
        </div>
      </div>
    </div>
  );
}

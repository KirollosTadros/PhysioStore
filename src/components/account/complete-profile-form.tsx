"use client";
import { useState } from "react";
import { useLocale } from "next-intl";
import { useTranslations } from "@/i18n/translate";
import { useRouter } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { FormAlert, TextField } from "@/components/ui/field";
import { getSupabaseBrowserClient } from "@/lib/supabase/browser";
import type { Governorate } from "@/lib/types";
import { api } from "./api";
import { AddressFields, addressPayload, emptyAddress, validateAddress, type AddressValues } from "./address-fields";

type Missing = "fullName" | "phone" | "emailVerified" | "address";

/** ACC-2: asks only for what is missing, once, before the first order. */
export function CompleteProfileForm({
  initial,
  missing,
  email,
  governorates,
  next,
}: {
  initial: { fullName: string; phone: string };
  missing: Missing[];
  email: string;
  governorates: Governorate[];
  next: string;
}) {
  const t = useTranslations("profile");
  const tch = useTranslations("checkout");
  const tc = useTranslations("common");
  const locale = useLocale();
  const router = useRouter();
  const needAddress = missing.includes("address");
  const needsDetails = missing.includes("fullName") || missing.includes("phone") || needAddress;
  const [fullName, setFullName] = useState(initial.fullName);
  const [phone, setPhone] = useState(initial.phone);
  const [address, setAddress] = useState<AddressValues>(emptyAddress);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [detailsDone, setDetailsDone] = useState(!needsDetails);
  const [resent, setResent] = useState<"idle" | "sent" | "error">("idle");
  const unverified = missing.includes("emailVerified");

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const req = t("requiredField");
    const errs: Record<string, string> = {};
    if (!fullName.trim()) errs.fullName = req;
    if (!phone.trim()) errs.phone = req;
    if (needAddress) Object.assign(errs, validateAddress(address, req));
    setErrors(errs);
    setFormError(null);
    if (Object.keys(errs).length) {
      document.getElementById(`cp-${Object.keys(errs)[0]}`)?.focus();
      return;
    }
    setBusy(true);
    const me = await api("/api/v1/me", "PATCH", { fullName: fullName.trim(), phone });
    if (!me.ok) {
      setBusy(false);
      if (me.fields?.phone) setErrors({ phone: t("phoneInvalid") });
      else if (me.fields?.fullName) setErrors({ fullName: req });
      else setFormError(tc("errorBody"));
      return;
    }
    if (needAddress) {
      const a = await api("/api/v1/me/addresses", "POST", { ...addressPayload(address), isDefault: true });
      if (!a.ok) {
        setBusy(false);
        const f: Record<string, string> = {};
        for (const k of Object.keys(a.fields ?? {})) f[k] = req;
        setErrors(f);
        if (!Object.keys(f).length) setFormError(tc("errorBody"));
        return;
      }
    }
    setBusy(false);
    if (unverified) {
      setDetailsDone(true);
      router.refresh();
    } else {
      router.push(next.replace(/^\/(ar|en)(?=\/|$)/, "") || "/");
      router.refresh();
    }
  }

  async function resend() {
    const { error } = await getSupabaseBrowserClient().auth.resend({
      type: "signup",
      email,
      options: { emailRedirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(next)}` },
    });
    setResent(error ? "error" : "sent");
  }

  return (
    <div className="space-y-6">
      {unverified && (
        <section aria-labelledby="verify-title" className="rounded-[12px] border border-warning-fg/25 bg-warning-bg p-5">
          <h2 id="verify-title" className="text-[17px] font-bold text-warning-fg">
            {tch("verifyTitle")}
          </h2>
          <p className="mt-1.5 text-[15px] leading-relaxed text-ink">{tch("verifyBody", { email })}</p>
          <div className="mt-3 flex flex-wrap items-center gap-3">
            <Button variant="secondary" size="sm" onClick={resend} disabled={resent === "sent"}>
              {tch("resend")}
            </Button>
            {resent === "sent" && (
              <p role="status" className="text-[14px] font-medium text-success-fg">
                {tch("resent")}
              </p>
            )}
            {resent === "error" && (
              <p role="alert" className="text-[14px] font-medium text-danger-fg">
                {tch("rateLimited")}
              </p>
            )}
          </div>
        </section>
      )}

      {detailsDone ? (
        needsDetails && <FormAlert tone="success">{t("saved")}</FormAlert>
      ) : (
        <form onSubmit={submit} noValidate className="space-y-6">
          {formError && <FormAlert>{formError}</FormAlert>}
          <div className="rounded-[12px] border border-border bg-surface p-5 md:p-6">
            <div className="grid gap-4 sm:grid-cols-2">
              <TextField id="cp-fullName" label={t("fullName")} required value={fullName} onChange={(e) => setFullName(e.target.value)} error={errors.fullName} autoComplete="name" maxLength={120} />
              <TextField
                id="cp-phone"
                label={t("phone")}
                required
                type="tel"
                inputMode="tel"
                dir="ltr"
                className="text-start rtl:text-right"
                hint={t("phoneHint")}
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                error={errors.phone}
                autoComplete="tel-national"
              />
            </div>
          </div>
          {needAddress && (
            <section aria-labelledby="cp-address-title" className="space-y-4 rounded-[12px] border border-border bg-surface p-5 md:p-6">
              <h2 id="cp-address-title" className="text-[17px] font-bold text-ink">
                {t("firstAddress")}
              </h2>
              <AddressFields value={address} onChange={setAddress} errors={errors} governorates={governorates} locale={locale} idPrefix="cp" />
            </section>
          )}
          <Button type="submit" size="lg" className="w-full sm:w-auto sm:min-w-[240px]" disabled={busy}>
            {busy ? tc("loading") : t("save")}
          </Button>
        </form>
      )}
    </div>
  );
}

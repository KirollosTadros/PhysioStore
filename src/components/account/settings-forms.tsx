"use client";
import { useState } from "react";
import { useTranslations } from "@/i18n/translate";
import { useRouter } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { FormAlert, SelectField, TextField } from "@/components/ui/field";
import { getSupabaseBrowserClient } from "@/lib/supabase/browser";
import { cart } from "@/lib/cart/store";
import { api } from "./api";

export function ProfileSettings({ initial, email }: { initial: { fullName: string; phone: string; language: "ar" | "en" }; email: string }) {
  const t = useTranslations("settings");
  const tp = useTranslations("profile");
  const tc = useTranslations("common");
  const router = useRouter();
  const [v, setV] = useState(initial);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [notice, setNotice] = useState<{ tone: "success" | "danger"; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    const errs: Record<string, string> = {};
    if (!v.fullName.trim()) errs.fullName = tp("requiredField");
    if (!v.phone.trim()) errs.phone = tp("requiredField");
    setErrors(errs);
    setNotice(null);
    if (Object.keys(errs).length) return;
    setBusy(true);
    const r = await api("/api/v1/me", "PATCH", { fullName: v.fullName.trim(), phone: v.phone, language: v.language });
    setBusy(false);
    if (!r.ok) {
      if (r.fields?.phone) setErrors({ phone: tp("phoneInvalid") });
      else setNotice({ tone: "danger", text: tc("errorBody") });
      return;
    }
    setNotice({ tone: "success", text: t("saved") });
    router.refresh();
  }

  return (
    <form onSubmit={save} noValidate className="space-y-4">
      {notice && <FormAlert tone={notice.tone}>{notice.text}</FormAlert>}
      <TextField label={t("email")} value={email} disabled readOnly dir="ltr" className="text-start rtl:text-right" />
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField label={tp("fullName")} required value={v.fullName} onChange={(e) => setV({ ...v, fullName: e.target.value })} error={errors.fullName} autoComplete="name" maxLength={120} />
        <TextField
          label={tp("phone")}
          required
          type="tel"
          inputMode="tel"
          dir="ltr"
          className="text-start rtl:text-right"
          hint={tp("phoneHint")}
          value={v.phone}
          onChange={(e) => setV({ ...v, phone: e.target.value })}
          error={errors.phone}
          autoComplete="tel-national"
        />
      </div>
      <SelectField label={t("language")} hint={t("languageHint")} value={v.language} onChange={(e) => setV({ ...v, language: e.target.value as "ar" | "en" })}>
        <option value="ar">{t("arabic")}</option>
        <option value="en">{t("english")}</option>
      </SelectField>
      <Button type="submit" disabled={busy}>
        {t("save")}
      </Button>
    </form>
  );
}

/** ACC-7. Refused while an order is being prepared or delivered. */
export function DeleteAccount() {
  const t = useTranslations("settings");
  const tc = useTranslations("common");
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function remove() {
    setBusy(true);
    setError(null);
    const r = await api("/api/v1/me", "DELETE", { confirm: true });
    if (!r.ok) {
      setBusy(false);
      setError(r.code === "ACTIVE_ORDERS" ? t("deleteActive") : tc("errorBody"));
      return;
    }
    cart.clear();
    await getSupabaseBrowserClient().auth.signOut().catch(() => undefined);
    router.replace("/?deleted=1");
    router.refresh();
  }

  return (
    <div className="space-y-3">
      <p className="text-[15px] leading-relaxed text-muted">{t("deleteBody")}</p>
      {error && <FormAlert>{error}</FormAlert>}
      <ConfirmDialog
        title={t("deleteConfirmTitle")}
        body={t("deleteConfirmBody")}
        confirmLabel={t("deleteButton")}
        cancelLabel={tc("cancel")}
        danger
        onConfirm={remove}
        trigger={(open) => (
          <Button variant="danger" onClick={open} disabled={busy}>
            {t("deleteButton")}
          </Button>
        )}
      />
    </div>
  );
}

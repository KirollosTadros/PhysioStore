"use client";
import { useState } from "react";
import { useTranslations } from "next-intl";
import { useRouter } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { FormAlert, TextField } from "@/components/ui/field";
import { api } from "@/components/account/api";
import type { StoreSettings } from "@/lib/server/admin-ops";

export function SettingsForm({ initial }: { initial: StoreSettings }) {
  const t = useTranslations("admin.settings");
  const router = useRouter();
  const [v, setV] = useState({
    quoteDefaultHours: String(initial.quoteDefaultHours),
    responseTimeHours: String(initial.responseTimeHours),
    staffEmail: initial.staffEmail,
    whatsappNumber: initial.whatsappNumber,
    staffMfaRequired: initial.staffMfaRequired,
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [notice, setNotice] = useState<{ tone: "success" | "danger"; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setNotice(null);
    const r = await api("/api/v1/admin/settings", "PATCH", {
      quoteDefaultHours: Number(v.quoteDefaultHours),
      responseTimeHours: Number(v.responseTimeHours),
      staffEmail: v.staffEmail.trim(),
      whatsappNumber: v.whatsappNumber.replace(/\D/g, ""),
      staffMfaRequired: v.staffMfaRequired,
    });
    setBusy(false);
    if (!r.ok) {
      const f: Record<string, string> = {};
      for (const k of Object.keys(r.fields ?? {})) f[k] = t("invalid");
      setErrors(f);
      setNotice({ tone: "danger", text: t("invalid") });
      return;
    }
    setErrors({});
    setNotice({ tone: "success", text: t("saved") });
    router.refresh();
  }

  const num = (k: "quoteDefaultHours" | "responseTimeHours") => ({
    value: v[k],
    inputMode: "numeric" as const,
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => setV({ ...v, [k]: e.target.value }),
    error: errors[k],
  });

  return (
    <form onSubmit={save} noValidate className="max-w-2xl space-y-5 rounded-[14px] border border-border bg-surface p-5 md:p-6">
      {notice && <FormAlert tone={notice.tone}>{notice.text}</FormAlert>}
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField label={t("quoteHours")} hint={t("quoteHoursHint")} {...num("quoteDefaultHours")} />
        <TextField label={t("responseHours")} hint={t("responseHoursHint")} {...num("responseTimeHours")} />
      </div>
      <TextField label={t("staffEmail")} type="email" dir="ltr" value={v.staffEmail} error={errors.staffEmail} onChange={(e) => setV({ ...v, staffEmail: e.target.value })} />
      <TextField label={t("whatsapp")} hint={t("whatsappHint")} dir="ltr" inputMode="tel" value={v.whatsappNumber} error={errors.whatsappNumber} onChange={(e) => setV({ ...v, whatsappNumber: e.target.value })} />
      <label className="flex items-start gap-3 rounded-[10px] border border-border p-4">
        <input type="checkbox" className="mt-0.5 h-5 w-5 accent-[var(--color-primary)]" checked={v.staffMfaRequired} onChange={(e) => setV({ ...v, staffMfaRequired: e.target.checked })} />
        <span>
          <span className="block font-semibold text-ink">{t("mfa")}</span>
          <span className="block text-[14px] text-muted">{t("mfaHint")}</span>
        </span>
      </label>
      <Button type="submit" disabled={busy}>
        {t("save")}
      </Button>
    </form>
  );
}

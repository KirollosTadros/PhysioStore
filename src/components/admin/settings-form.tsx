"use client";
import { useState } from "react";
import { useTranslations } from "@/i18n/translate";
import { useRouter } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { FormAlert, TextField } from "@/components/ui/field";
import { api } from "@/components/account/api";
import { westernDigits } from "@/lib/digits";
import type { StoreSettings } from "@/lib/server/admin-ops";

export function SettingsForm({ initial, whatsappNumber }: { initial: StoreSettings; whatsappNumber: string }) {
  const t = useTranslations("admin.settings");
  const router = useRouter();
  const [v, setV] = useState({
    quoteDefaultHours: String(initial.quoteDefaultHours),
    staffEmail: initial.staffEmail,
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
      staffEmail: v.staffEmail.trim(),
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

  const num = (k: "quoteDefaultHours") => ({
    value: v[k],
    inputMode: "numeric" as const,
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => setV({ ...v, [k]: westernDigits(e.target.value) }),
    error: errors[k],
  });

  return (
    <form onSubmit={save} noValidate className="max-w-2xl space-y-5 rounded-[14px] border border-border bg-surface p-5 md:p-6">
      {notice && <FormAlert tone={notice.tone}>{notice.text}</FormAlert>}
      <TextField label={t("quoteHours")} hint={t("quoteHoursHint")} wrapperClassName="max-w-[260px]" {...num("quoteDefaultHours")} />
      <TextField label={t("staffEmail")} type="email" dir="ltr" value={v.staffEmail} error={errors.staffEmail} onChange={(e) => setV({ ...v, staffEmail: e.target.value })} />
      <div className="rounded-[10px] border border-border bg-background/60 p-4 text-[14px]">
        <p className="font-semibold text-ink">{t("fixedTitle")}</p>
        <ul className="mt-2 list-disc space-y-1 ps-5 text-muted">
          <li>
            {t("whatsappFixed")} <bdi dir="ltr" className="font-semibold text-ink">+{whatsappNumber}</bdi>
          </li>
          <li>{t("mfaFixed")}</li>
          <li>{t("responseFixed")}</li>
        </ul>
      </div>
      <Button type="submit" disabled={busy}>
        {t("save")}
      </Button>
    </form>
  );
}

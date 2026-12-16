"use client";
import { useState } from "react";
import { Check } from "lucide-react";
import { useLocale } from "next-intl";
import { useTranslations } from "@/i18n/translate";
import { useRouter } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { inputClasses } from "@/components/ui/field";
import { api } from "@/components/account/api";
import { formatAmount, parseEgpToPiasters } from "@/lib/money";
import type { AdminGovernorate } from "@/lib/server/admin-ops";
import { cn } from "@/lib/utils";

function FeeRow({ g }: { g: AdminGovernorate }) {
  const t = useTranslations("admin.fees");
  const locale = useLocale();
  const router = useRouter();
  const initialFee = formatAmount(g.deliveryFee).replace(/,/g, "");
  const [fee, setFee] = useState(initialFee);
  const [active, setActive] = useState(g.isActive);
  const [state, setState] = useState<"idle" | "busy" | "saved" | "error">("idle");
  const dirty = fee !== initialFee || active !== g.isActive;
  const name = locale === "ar" ? g.nameAr : g.nameEn;

  async function save() {
    const piasters = parseEgpToPiasters(fee);
    if (piasters == null || piasters > 1_000_000) {
      setState("error");
      return;
    }
    setState("busy");
    const r = await api(`/api/v1/admin/governorates/${g.id}`, "PATCH", { deliveryFee: piasters, isActive: active });
    setState(r.ok ? "saved" : "error");
    if (r.ok) router.refresh();
  }

  return (
    <tr className="align-middle">
      <th scope="row" className="px-4 py-3 text-start font-semibold text-ink">
        {name}
      </th>
      <td className="px-4 py-3">
        <label className="sr-only" htmlFor={`fee-${g.id}`}>{`${t("fee")} — ${name}`}</label>
        <input
          id={`fee-${g.id}`}
          inputMode="decimal"
          className={cn(inputClasses, "h-10 w-32 tabular-nums")}
          value={fee}
          aria-invalid={state === "error"}
          onChange={(e) => {
            setFee(e.target.value);
            setState("idle");
          }}
        />
        {state === "error" && <p className="mt-1 text-[13px] font-medium text-danger-fg">{t("invalid")}</p>}
      </td>
      <td className="px-4 py-3">
        <label className="inline-flex min-h-10 cursor-pointer items-center gap-2 text-[14px]">
          <input type="checkbox" className="h-5 w-5 accent-[var(--color-primary)]" checked={active} onChange={(e) => { setActive(e.target.checked); setState("idle"); }} />
          <span className="sr-only">{`${t("active")} — ${name}`}</span>
          <span aria-hidden="true">{t("active")}</span>
        </label>
      </td>
      <td className="px-4 py-3 text-end">
        {state === "saved" && !dirty ? (
          <span role="status" className="inline-flex items-center gap-1 text-[14px] font-semibold text-success-fg">
            <Check className="h-4 w-4" aria-hidden="true" />
            {t("saved")}
          </span>
        ) : (
          <Button size="sm" variant="secondary" disabled={!dirty || state === "busy"} onClick={save}>
            {t("save")}
          </Button>
        )}
      </td>
    </tr>
  );
}

export function FeesAdmin({ governorates }: { governorates: AdminGovernorate[] }) {
  const t = useTranslations("admin.fees");
  return (
    <div className="relative overflow-x-auto rounded-[14px] border border-border bg-surface">
      <table className="w-full min-w-[560px] text-[14px]">
        <thead className="border-b border-border bg-background/60 text-[13px] text-muted">
          <tr>
            <th scope="col" className="px-4 py-3 text-start font-semibold">{t("governorate")}</th>
            <th scope="col" className="px-4 py-3 text-start font-semibold">{t("fee")}</th>
            <th scope="col" className="px-4 py-3 text-start font-semibold">{t("active")}</th>
            <th scope="col" className="px-4 py-3"><span className="sr-only">{t("save")}</span></th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border">
          {governorates.map((g) => (
            <FeeRow key={g.id} g={g} />
          ))}
        </tbody>
      </table>
    </div>
  );
}

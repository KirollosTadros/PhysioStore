"use client";
import { Minus, Plus } from "lucide-react";
import { useLocale } from "next-intl";
import { useTranslations } from "@/i18n/translate";
import { formatNumber, westernDigits } from "@/lib/digits";
import { cn } from "@/lib/utils";

export function QuantityStepper({
  value,
  onChange,
  min = 1,
  max = 99,
  size = "md",
  label,
}: {
  value: number;
  onChange: (v: number) => void;
  min?: number;
  max?: number;
  size?: "md" | "sm";
  label?: string;
}) {
  const t = useTranslations("product");
  const locale = useLocale();
  const btn = cn(
    "grid place-items-center text-ink transition-colors hover:bg-primary-tint disabled:opacity-40 disabled:hover:bg-transparent",
    size === "md" ? "h-11 w-11" : "h-9 w-9",
  );
  return (
    <div className="inline-flex items-center rounded-[8px] border border-border-input bg-surface" role="group" aria-label={label ?? t("quantity")}>
      <button type="button" className={cn(btn, "rounded-s-[7px]")} onClick={() => onChange(Math.max(min, value - 1))} disabled={value <= min} aria-label={t("decrease")}>
        <Minus className="h-4 w-4" aria-hidden="true" />
      </button>
      <input
        type="text"
        inputMode="numeric"
        value={formatNumber(value, locale)}
        aria-label={label ?? t("quantity")}
        onChange={(e) => {
          // Accepts Western or Arabic-Indic digits (D9).
          const digits = westernDigits(e.target.value).replace(/\D/g, "");
          if (digits) onChange(Math.min(max, Math.max(min, Number(digits))));
        }}
        className={cn(
          "w-12 border-x border-border bg-transparent text-center font-semibold tabular-nums outline-none [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none",
          size === "md" ? "h-11" : "h-9",
        )}
      />
      <button type="button" className={cn(btn, "rounded-e-[7px]")} onClick={() => onChange(Math.min(max, value + 1))} disabled={value >= max} aria-label={t("increase")}>
        <Plus className="h-4 w-4" aria-hidden="true" />
      </button>
    </div>
  );
}

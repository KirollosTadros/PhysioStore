import { formatPrice, formatPriceRange } from "@/lib/money";
import type { Locale } from "@/i18n/routing";
import { cn } from "@/lib/utils";

export function PriceRange({ min, max, locale, className }: { min: number; max: number; locale: Locale; className?: string }) {
  return <span className={cn("font-semibold tabular-nums", className)}>{formatPriceRange(min, max, locale)}</span>;
}

export function Price({ value, locale, className }: { value: number; locale: Locale; className?: string }) {
  return <span className={cn("font-semibold tabular-nums", className)}>{formatPrice(value, locale)}</span>;
}

/**
 * Estimate band with an optional confirmed-price marker. The band is the
 * product's range; the marker shows where the confirmed price landed. The
 * scale extends past the band so a price above the range is visibly outside it.
 */
export function RangeBar({
  min,
  max,
  confirmed,
  className,
  label,
}: {
  min: number;
  max: number;
  confirmed?: number | null;
  className?: string;
  label?: string;
}) {
  const span = Math.max(max - min, max * 0.08, 1);
  const lo = min - span * 0.45;
  const hi = Math.max(max + span * 0.45, confirmed != null ? confirmed + span * 0.15 : 0);
  const pos = (v: number) => `${Math.min(100, Math.max(0, ((v - lo) / (hi - lo)) * 100))}%`;
  const above = confirmed != null && confirmed > max;
  return (
    <div className={cn("relative h-2.5 w-full", className)} role="img" aria-label={label}>
      <div className="absolute inset-0 rounded-full bg-neutral-bg" />
      <div
        className="absolute inset-y-0 rounded-full bg-primary/25"
        style={{ insetInlineStart: pos(min), width: `calc(${pos(max)} - ${pos(min)})` }}
      />
      {confirmed != null && (
        <div
          className={cn(
            "absolute top-1/2 h-4 w-4 -translate-y-1/2 rounded-full border-2 border-white shadow-[0_1px_3px_rgb(0_0_0/0.25)] rtl:translate-x-1/2 ltr:-translate-x-1/2",
            above ? "bg-warning-fg" : "bg-accent",
          )}
          style={{ insetInlineStart: pos(confirmed) }}
        />
      )}
    </div>
  );
}

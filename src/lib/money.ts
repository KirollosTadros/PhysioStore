import type { Locale } from "@/i18n/routing";
import { westernDigits } from "@/lib/digits";

/**
 * Money is stored as whole piasters: EGP 5,000 = 500000. Without a locale the
 * result uses Western digits (for input fields); with "ar" it uses
 * Arabic-Indic digits (D9).
 */
export function formatAmount(piasters: number, locale: Locale = "en"): string {
  const egp = piasters / 100;
  const hasFraction = piasters % 100 !== 0;
  return egp.toLocaleString(locale === "ar" ? "ar-EG" : "en-US", {
    minimumFractionDigits: hasFraction ? 2 : 0,
    maximumFractionDigits: 2,
  });
}

/** "EGP 5,000" or "٥٬٠٠٠ ج.م". */
export function formatPrice(piasters: number, locale: Locale): string {
  const n = formatAmount(piasters, locale);
  return locale === "ar" ? `${n} ج.م` : `EGP ${n}`;
}

/** "EGP 5,000 – 7,000", "5,000 – 7,000 ج.م", or "About EGP 5,000" when equal (CAT-3). */
export function formatPriceRange(min: number, max: number, locale: Locale): string {
  if (min === max) {
    return locale === "ar" ? `حوالي ${formatAmount(min, locale)} ج.م` : `About EGP ${formatAmount(min)}`;
  }
  const range = `${formatAmount(min, locale)} – ${formatAmount(max, locale)}`;
  return locale === "ar" ? `${range} ج.م` : `EGP ${range}`;
}

/** Parse a typed EGP amount ("5,000", "5000.5") into piasters. */
export function parseEgpToPiasters(input: string): number | null {
  const cleaned = westernDigits(input).replace(/[,\s]/g, "");
  if (!/^\d+(\.\d{1,2})?$/.test(cleaned)) return null;
  return Math.round(Number(cleaned) * 100);
}

/** CAT-5: does [min,max] overlap the chosen filter range? */
export function rangesOverlap(min: number, max: number, filterMin?: number | null, filterMax?: number | null): boolean {
  if (filterMin != null && max < filterMin) return false;
  if (filterMax != null && min > filterMax) return false;
  return true;
}

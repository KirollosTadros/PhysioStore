import type { Locale } from "@/i18n/routing";

/** Money is stored as whole piasters: EGP 5,000 = 500000. */
export function formatAmount(piasters: number): string {
  const egp = piasters / 100;
  const hasFraction = piasters % 100 !== 0;
  return egp.toLocaleString("en-US", {
    minimumFractionDigits: hasFraction ? 2 : 0,
    maximumFractionDigits: 2,
  });
}

/** "EGP 5,000" or "5,000 ج.م". Digits 0–9 in both languages. */
export function formatPrice(piasters: number, locale: Locale): string {
  const n = formatAmount(piasters);
  return locale === "ar" ? `${n} ج.م` : `EGP ${n}`;
}

/** "EGP 5,000 – 7,000", "5,000 – 7,000 ج.م", or "About EGP 5,000" when equal (CAT-3). */
export function formatPriceRange(min: number, max: number, locale: Locale): string {
  if (min === max) {
    return locale === "ar" ? `حوالي ${formatAmount(min)} ج.م` : `About EGP ${formatAmount(min)}`;
  }
  const range = `${formatAmount(min)} – ${formatAmount(max)}`;
  return locale === "ar" ? `${range} ج.م` : `EGP ${range}`;
}

/** Parse a typed EGP amount ("5,000", "5000.5") into piasters. */
export function parseEgpToPiasters(input: string): number | null {
  const cleaned = input.replace(/[,\s]/g, "").replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660));
  if (!/^\d+(\.\d{1,2})?$/.test(cleaned)) return null;
  return Math.round(Number(cleaned) * 100);
}

/** CAT-5: does [min,max] overlap the chosen filter range? */
export function rangesOverlap(min: number, max: number, filterMin?: number | null, filterMax?: number | null): boolean {
  if (filterMin != null && max < filterMin) return false;
  if (filterMax != null && min > filterMax) return false;
  return true;
}

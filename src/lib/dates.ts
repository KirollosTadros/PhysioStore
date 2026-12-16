import type { Locale } from "@/i18n/routing";
import { formatNumber } from "@/lib/digits";

// Times are stored in UTC and shown in Cairo time. Arabic uses Arabic-Indic digits (D9).
const tz = "Africa/Cairo";

function parts(iso: string, locale: Locale, opts: Intl.DateTimeFormatOptions) {
  const loc = locale === "ar" ? "ar-EG" : "en-US";
  return new Intl.DateTimeFormat(loc, { timeZone: tz, ...opts }).format(new Date(iso));
}

/** "18 Dec, 5:00 PM" / "١٨ ديسمبر، ٥:٠٠ م" */
export function formatDateTime(iso: string, locale: Locale) {
  const day = parts(iso, locale, { day: "numeric" });
  const month = parts(iso, locale, { month: "short" });
  const time = parts(iso, locale, { hour: "numeric", minute: "2-digit", hour12: true });
  return locale === "ar" ? `${day} ${month}، ${time}` : `${day} ${month}, ${time}`;
}

/** "18 Dec 2026" / "١٨ ديسمبر ٢٠٢٦" */
export function formatDate(iso: string, locale: Locale) {
  const day = parts(iso, locale, { day: "numeric" });
  const month = parts(iso, locale, { month: "short" });
  const year = parts(iso, locale, { year: "numeric" });
  return `${day} ${month} ${year}`;
}

export function hoursUntil(iso: string, now = Date.now()) {
  return (new Date(iso).getTime() - now) / 3600e3;
}

/** Compact age for staff lists: "45 min", "26 h", "3 d" / "45 د", "26 س", "3 ي". */
export function formatAge(iso: string, locale: Locale, now = Date.now()) {
  const mins = Math.max(0, Math.round((now - new Date(iso).getTime()) / 60e3));
  const ar = locale === "ar";
  if (mins < 60) return ar ? `${formatNumber(mins, locale)} د` : `${mins} min`;
  const hours = Math.floor(mins / 60);
  if (hours < 48) return ar ? `${formatNumber(hours, locale)} س` : `${hours} h`;
  const days = Math.floor(hours / 24);
  return ar ? `${formatNumber(days, locale)} ي` : `${days} d`;
}

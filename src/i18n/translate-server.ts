// Drop-in for next-intl/server's getTranslations, with Arabic-Indic digits
// on Arabic pages (see src/lib/digits.ts).
import { getLocale, getTranslations as getNextIntlTranslations } from "next-intl/server";
import { withLocalDigits } from "./with-digits";

export async function getTranslations(opts?: string | { locale: string; namespace?: string }) {
  if (typeof opts === "object") {
    return withLocalDigits(await getNextIntlTranslations(opts), opts.locale);
  }
  const t = await getNextIntlTranslations(opts);
  return withLocalDigits(t, await getLocale());
}

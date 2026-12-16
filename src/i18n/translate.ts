// Drop-in for next-intl's useTranslations: on Arabic pages the text comes
// back with Arabic-Indic digits (see src/lib/digits.ts). Works in server
// and client components.
import { useLocale, useTranslations as useNextIntlTranslations } from "next-intl";
import { withLocalDigits } from "./with-digits";

export function useTranslations(namespace?: string) {
  const t = useNextIntlTranslations(namespace);
  return withLocalDigits(t, useLocale());
}

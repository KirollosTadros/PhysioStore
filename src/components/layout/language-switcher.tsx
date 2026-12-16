"use client";
import { useLocale } from "next-intl";
import { useTranslations } from "@/i18n/translate";
import { useSearchParams } from "next/navigation";
import { Link, usePathname } from "@/i18n/navigation";
import { Globe } from "lucide-react";
import { cn } from "@/lib/utils";

/** Keeps the user on the same page (and query) when switching language. */
export function LanguageSwitcher({ className }: { className?: string }) {
  const t = useTranslations("common");
  const locale = useLocale();
  const other = locale === "ar" ? "en" : "ar";
  const pathname = usePathname();
  const search = useSearchParams();
  const query = Object.fromEntries(search.entries());
  return (
    <Link
      href={{ pathname, query }}
      locale={other}
      lang={other}
      hrefLang={other}
      aria-label={t("switchLanguageLabel")}
      className={cn(
        "inline-flex h-11 min-w-11 items-center justify-center gap-1.5 rounded-full px-2.5 sm:px-3 text-[15px] font-semibold text-ink transition-colors hover:bg-primary-tint hover:text-primary",
        className,
      )}
    >
      <Globe className="hidden h-[18px] w-[18px] sm:block" aria-hidden="true" />
      <span className="sm:hidden">{other === "ar" ? "ع" : "EN"}</span>
      <span className="hidden sm:inline">{t("switchLanguage")}</span>
    </Link>
  );
}

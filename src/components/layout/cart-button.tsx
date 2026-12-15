"use client";
import { ClipboardList } from "lucide-react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { useCartCount } from "@/lib/cart/store";

export function CartButton() {
  const t = useTranslations("common");
  const count = useCartCount();
  return (
    <Link
      href="/cart"
      aria-label={t("cartWithCount", { count })}
      className="relative inline-flex h-11 items-center gap-2 rounded-full bg-primary px-3.5 text-[15px] font-semibold text-white transition-colors hover:bg-primary-dark md:px-4"
    >
      <ClipboardList className="h-[18px] w-[18px]" aria-hidden="true" />
      <span className="hidden sm:inline">{t("cart")}</span>
      {count > 0 && (
        <span
          aria-hidden="true"
          className="grid h-5 min-w-5 place-items-center rounded-full bg-white px-1 text-[12px] font-bold tabular-nums text-primary-deep"
        >
          {count}
        </span>
      )}
    </Link>
  );
}

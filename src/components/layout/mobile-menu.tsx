"use client";
import { useEffect, useRef } from "react";
import { Menu, X, ChevronLeft, ChevronRight } from "lucide-react";
import { useLocale } from "next-intl";
import { useTranslations } from "@/i18n/translate";
import { Link, usePathname } from "@/i18n/navigation";
import type { Category } from "@/lib/types";
import { whatsappHref, WhatsAppIcon } from "@/components/shop/whatsapp";

export function MobileMenu({ categories, signedIn }: { categories: Category[]; signedIn: boolean }) {
  const t = useTranslations("common");
  const tf = useTranslations("footer");
  const locale = useLocale();
  const ref = useRef<HTMLDialogElement>(null);
  const pathname = usePathname();
  const Chevron = locale === "ar" ? ChevronLeft : ChevronRight;

  useEffect(() => {
    ref.current?.close();
  }, [pathname]);

  return (
    <>
      <button
        type="button"
        onClick={() => ref.current?.showModal()}
        className="grid h-11 w-11 place-items-center rounded-full text-ink hover:bg-primary-tint md:hidden"
        aria-label={t("menu")}
      >
        <Menu className="h-6 w-6" aria-hidden="true" />
      </button>
      <dialog
        ref={ref}
        aria-label={t("menu")}
        className="m-0 h-dvh max-h-none w-[min(88vw,360px)] max-w-none bg-surface p-0 backdrop:bg-ink/40 open:flex open:flex-col ltr:mr-auto rtl:ml-auto"
        onClick={(e) => {
          if (e.target === ref.current) ref.current?.close();
        }}
      >
        <div className="flex h-16 items-center justify-between border-b border-border px-4">
          <span className="text-[17px] font-semibold">{t("menu")}</span>
          <button type="button" onClick={() => ref.current?.close()} className="grid h-11 w-11 place-items-center rounded-full hover:bg-primary-tint" aria-label={t("close")}>
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>
        <nav className="flex-1 overflow-y-auto px-2 py-3" aria-label={tf("shop")}>
          <ul>
            <li>
              <Link href="/products" className="flex min-h-12 items-center justify-between rounded-[8px] px-3 font-semibold hover:bg-primary-tint">
                {t("allProducts")}
                <Chevron className="h-4 w-4 text-muted" aria-hidden="true" />
              </Link>
            </li>
            {categories.map((c) => (
              <li key={c.id}>
                <Link href={`/categories/${c.slug}`} className="flex min-h-12 items-center justify-between rounded-[8px] px-3 hover:bg-primary-tint">
                  {locale === "ar" ? c.nameAr : c.nameEn}
                  <Chevron className="h-4 w-4 text-muted" aria-hidden="true" />
                </Link>
              </li>
            ))}
          </ul>
          <hr className="my-3 border-border" />
          <ul className="text-[15px]">
            <li><Link href={signedIn ? "/account/orders" : "/sign-in"} className="flex min-h-12 items-center rounded-[8px] px-3 hover:bg-primary-tint">{signedIn ? t("account") : t("signIn")}</Link></li>
            <li><Link href="/how-ordering-works" className="flex min-h-12 items-center rounded-[8px] px-3 hover:bg-primary-tint">{tf("howOrdering")}</Link></li>
            <li><Link href="/delivery" className="flex min-h-12 items-center rounded-[8px] px-3 hover:bg-primary-tint">{tf("delivery")}</Link></li>
            <li><Link href="/contact" className="flex min-h-12 items-center rounded-[8px] px-3 hover:bg-primary-tint">{tf("contact")}</Link></li>
          </ul>
        </nav>
        <div className="border-t border-border p-4">
          <a href={whatsappHref()} target="_blank" rel="noopener noreferrer" className="flex min-h-12 items-center justify-center gap-2 rounded-[8px] border border-border-input font-semibold text-primary-deep hover:border-primary">
            <WhatsAppIcon /> {t("whatsapp")}
          </a>
        </div>
      </dialog>
    </>
  );
}

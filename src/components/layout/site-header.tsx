import { Suspense } from "react";
import { UserRound } from "lucide-react";
import { getLocale } from "next-intl/server";
import { getTranslations } from "@/i18n/translate-server";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { Logo } from "@/components/ui/logo";
import { getCategoryTree } from "@/lib/server/catalog";
import { getSessionContext } from "@/lib/server/auth";
import { SearchBox } from "./search-box";
import { LanguageSwitcher } from "./language-switcher";
import { CartButton } from "./cart-button";
import { MobileMenu } from "./mobile-menu";

export async function SiteHeader() {
  const locale = (await getLocale()) as Locale;
  const t = await getTranslations("common");
  const tf = await getTranslations("footer");
  const [categories, session] = await Promise.all([getCategoryTree(), getSessionContext()]);
  const signedIn = !!session;
  const isStaff = session?.profile.role === "staff" || session?.profile.role === "admin";
  const firstName = session?.profile.fullName?.split(" ")[0];

  return (
    <header className="sticky top-0 z-40 border-b border-border bg-surface/95 backdrop-blur supports-[backdrop-filter]:bg-surface/85">
      <div className="container-page flex h-16 items-center gap-2 md:h-[72px] md:gap-4">
        <MobileMenu categories={categories} signedIn={signedIn} />
        <Link href="/" className="me-auto shrink-0 rounded-[8px] md:me-0" aria-label={t("brand")}>
          <Logo name={locale === "ar" ? "PhysioStore" : "PhysioStore"} />
        </Link>
        <SearchBox className="mx-auto hidden w-full max-w-[540px] md:block" id="search-desktop" />
        <nav className="flex items-center gap-0.5 md:gap-1" aria-label={t("account")}>
          <Suspense fallback={<span className="inline-block h-11 w-[88px]" />}>
            <LanguageSwitcher />
          </Suspense>
          {isStaff && (
            <Link href="/admin" className="hidden h-11 items-center rounded-full px-3 text-[15px] font-semibold text-ink hover:bg-primary-tint lg:inline-flex">
              Admin
            </Link>
          )}
          <Link
            href={signedIn ? "/account/orders" : "/sign-in"}
            className="hidden h-11 items-center gap-2 rounded-full px-3 text-[15px] font-semibold text-ink transition-colors hover:bg-primary-tint hover:text-primary sm:inline-flex"
            aria-label={signedIn ? t("account") : t("signIn")}
          >
            <UserRound className="h-[18px] w-[18px]" aria-hidden="true" />
            <span className="hidden lg:inline">{signedIn ? (firstName ?? t("account")) : t("signIn")}</span>
          </Link>
          <CartButton />
        </nav>
      </div>
      <div className="container-page pb-3 md:hidden">
        <SearchBox id="search-mobile" />
      </div>
      <div className="hidden border-t border-border md:block">
        <nav className="container-page [mask-image:linear-gradient(to_left,transparent,black_32px)] rtl:[mask-image:linear-gradient(to_right,transparent,black_32px)] lg:[mask-image:none]" aria-label={tf("shop")}>
          <ul className="-mx-3 flex h-12 items-center gap-1 relative overflow-x-auto text-[15px]">
            {categories.map((c) => (
              <li key={c.id} className="shrink-0">
                <Link href={`/categories/${c.slug}`} className="inline-flex h-10 items-center rounded-full px-3 font-medium text-muted transition-colors hover:bg-primary-tint hover:text-primary-deep">
                  {locale === "ar" ? c.nameAr : c.nameEn}
                </Link>
              </li>
            ))}
            <li className="ms-auto shrink-0">
              <Link href="/how-ordering-works" className="inline-flex h-10 items-center rounded-full px-3 font-semibold text-primary hover:bg-primary-tint">
                {tf("howOrdering")}
              </Link>
            </li>
          </ul>
        </nav>
      </div>
    </header>
  );
}

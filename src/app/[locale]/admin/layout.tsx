import type { Metadata } from "next";
import { ExternalLink, LogOut } from "lucide-react";
import { setRequestLocale } from "next-intl/server";
import { getTranslations } from "@/i18n/translate-server";
import { Suspense } from "react";
import { Link } from "@/i18n/navigation";
import { AdminMobileNav, AdminSidebarNav } from "@/components/admin/admin-nav";
import { SignOutButton } from "@/components/auth/sign-out-button";
import { LanguageSwitcher } from "@/components/layout/language-switcher";
import { Logo } from "@/components/ui/logo";
import { ADMIN_SECTIONS } from "@/lib/admin-nav";
import { requireAdminPage } from "@/lib/server/admin-page";

export async function generateMetadata({ params }: LayoutProps<"/[locale]/admin">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "admin" });
  return { title: { default: t("title"), template: `%s · ${t("title")}` }, robots: { index: false, follow: false } };
}

export default async function AdminLayout({ children, params }: LayoutProps<"/[locale]/admin">) {
  const { locale } = await params;
  setRequestLocale(locale);
  const ctx = await requireAdminPage(locale, "/admin");
  const [t, tc] = await Promise.all([getTranslations("admin"), getTranslations("common")]);
  const items = ADMIN_SECTIONS.filter((s) => !s.admin || ctx.profile.role === "admin").map(({ key, href }) => ({ key, href }));
  const name = ctx.profile.fullName || ctx.user.email || "";

  const footer = (
    <div className="space-y-1">
      <p className="truncate px-3 pb-1 text-[13px] text-white/60">
        {name} · {t(`roles.${ctx.profile.role}`)}
      </p>
      <Link href="/" className="flex min-h-11 items-center gap-3 rounded-[10px] px-3 text-[15px] text-white/80 hover:bg-white/8 hover:text-white">
        <ExternalLink className="h-[18px] w-[18px] text-white/60" aria-hidden="true" />
        {t("viewStore")}
      </Link>
      <SignOutButton className="flex min-h-11 w-full items-center gap-3 rounded-[10px] px-3 text-start text-[15px] text-white/80 hover:bg-white/8 hover:text-white">
        <LogOut className="h-[18px] w-[18px] text-white/60 rtl:-scale-x-100" aria-hidden="true" />
        {t("signOut")}
      </SignOutButton>
    </div>
  );

  return (
    <div className="min-h-dvh bg-background lg:grid lg:grid-cols-[256px_1fr]">
      <a href="#admin-main" className="sr-only focus:not-sr-only focus:fixed focus:start-3 focus:top-3 focus:z-50 focus:rounded-[8px] focus:bg-surface focus:px-4 focus:py-2 focus:font-semibold">
        {tc("skipToContent")}
      </a>

      {/* Desktop sidebar */}
      <aside className="sticky top-0 hidden h-dvh flex-col bg-primary-deep text-white lg:flex">
        <div className="flex h-[72px] items-center gap-2 border-b border-white/10 px-5">
          <Link href="/admin" className="rounded-[8px]" aria-label={t("title")}>
            <Logo name={tc("brand")} inverted />
          </Link>
          <span className="rounded-full bg-white/12 px-2 py-0.5 text-[12px] font-semibold text-white/85">{t("title")}</span>
        </div>
        <div className="flex-1 overflow-y-auto p-3">
          <AdminSidebarNav items={items} />
        </div>
        <div className="border-t border-white/10 p-3">
          <Suspense>
            <LanguageSwitcher className="mb-1 w-full justify-start px-3 text-white/80 hover:bg-white/8 hover:text-white" />
          </Suspense>
          {footer}
        </div>
      </aside>

      {/* Mobile top bar */}
      <div className="sticky top-0 z-30 flex h-14 items-center gap-1 bg-primary-deep px-2 text-white lg:hidden">
        <AdminMobileNav items={items} footer={footer} />
        <Link href="/admin" className="me-auto rounded-[8px]" aria-label={t("title")}>
          <Logo name={tc("brand")} inverted className="[&_svg]:h-8 [&_svg]:w-8" />
        </Link>
        <Suspense>
          <LanguageSwitcher className="text-white hover:bg-white/10 hover:text-white" />
        </Suspense>
      </div>

      <main id="admin-main" className="min-w-0">
        {children}
      </main>
    </div>
  );
}

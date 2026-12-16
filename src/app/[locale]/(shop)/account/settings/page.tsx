import { redirect } from "next/navigation";
import { KeyRound } from "lucide-react";
import { setRequestLocale } from "next-intl/server";
import { getTranslations } from "@/i18n/translate-server";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { getSessionContext } from "@/lib/server/auth";
import { formatEgyptianMobile } from "@/lib/phone";
import { getMe } from "@/lib/server/account";
import { DeleteAccount, ProfileSettings } from "@/components/account/settings-forms";
import { buttonClasses } from "@/components/ui/button";

export const metadata = { robots: { index: false } };

function Section({ id, title, children, danger }: { id: string; title: string; children: React.ReactNode; danger?: boolean }) {
  return (
    <section aria-labelledby={id} className={`rounded-[14px] border bg-surface p-5 md:p-6 ${danger ? "border-danger-fg/25" : "border-border"}`}>
      <h2 id={id} className={`mb-4 text-[18px] font-bold ${danger ? "text-danger-fg" : "text-ink"}`}>
        {title}
      </h2>
      {children}
    </section>
  );
}

export default async function SettingsPage({ params }: PageProps<"/[locale]/account/settings">) {
  const { locale: l } = await params;
  const locale = l as Locale;
  setRequestLocale(locale);
  const ctx = await getSessionContext();
  if (!ctx) redirect(`/${locale}/sign-in`);
  const [t, me] = await Promise.all([getTranslations("settings"), getMe(ctx)]);
  return (
    <div className="container-page max-w-3xl space-y-6 py-6 md:py-10">
      <h1 className="text-[28px] font-bold leading-tight text-ink md:text-[34px]">{t("title")}</h1>
      <Section id="s-profile" title={t("profile")}>
        <ProfileSettings initial={{ fullName: me.fullName ?? "", phone: me.phone ? formatEgyptianMobile(me.phone) : "", language: me.language }} email={me.email ?? ""} />
      </Section>
      <Section id="s-password" title={t("password")}>
        <Link href="/forgot-password" className={buttonClasses("secondary", "md")}>
          <KeyRound className="h-4 w-4" aria-hidden="true" />
          {t("changePassword")}
        </Link>
      </Section>
      <Section id="s-delete" title={t("deleteTitle")} danger>
        <DeleteAccount />
      </Section>
    </div>
  );
}

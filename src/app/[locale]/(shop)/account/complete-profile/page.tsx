import { redirect } from "next/navigation";
import { setRequestLocale } from "next-intl/server";
import { getTranslations } from "@/i18n/translate-server";
import type { Locale } from "@/i18n/routing";
import { getSessionContext } from "@/lib/server/auth";
import { formatEgyptianMobile } from "@/lib/phone";
import { getMe } from "@/lib/server/account";
import { getGovernorates } from "@/lib/server/catalog";
import { safeNext } from "@/lib/safe-next";
import { CompleteProfileForm } from "@/components/account/complete-profile-form";

export const metadata = { robots: { index: false } };

export default async function CompleteProfilePage({ params, searchParams }: PageProps<"/[locale]/account/complete-profile">) {
  const { locale: l } = await params;
  const locale = l as Locale;
  setRequestLocale(locale);
  const sp = await searchParams;
  const next = safeNext(typeof sp.next === "string" ? sp.next : null, `/${locale}/account/orders`);
  const ctx = await getSessionContext();
  if (!ctx) redirect(`/${locale}/sign-in?next=${encodeURIComponent(`/${locale}/account/complete-profile?next=${encodeURIComponent(next)}`)}`);
  const me = await getMe(ctx);
  if (me.profileComplete) redirect(next);
  const [t, governorates] = await Promise.all([getTranslations("profile"), getGovernorates()]);
  return (
    <div className="container-page max-w-3xl py-8 md:py-12">
      <h1 className="text-[28px] font-bold leading-tight text-ink md:text-[34px]">{t("title")}</h1>
      <p className="mt-2 text-[16px] leading-relaxed text-muted">{t("lead")}</p>
      <div className="mt-6">
        <CompleteProfileForm
          initial={{ fullName: me.fullName ?? "", phone: me.phone ? formatEgyptianMobile(me.phone) : "" }}
          missing={me.missing}
          email={me.email ?? ""}
          governorates={governorates}
          next={next}
        />
      </div>
    </div>
  );
}

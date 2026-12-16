import { setRequestLocale } from "next-intl/server";
import { getTranslations } from "@/i18n/translate-server";
import { redirect } from "next/navigation";
import { AuthShell } from "@/components/auth/auth-shell";
import { MfaForm } from "@/components/auth/mfa-form";
import { getSessionContext } from "@/lib/server/auth";
import { safeNext } from "@/lib/safe-next";

export default async function MfaPage({ params, searchParams }: PageProps<"/[locale]/mfa">) {
  const { locale } = await params;
  setRequestLocale(locale);
  const ctx = await getSessionContext();
  if (!ctx) redirect(`/${locale}/sign-in`);
  const sp = await searchParams;
  const fallback = ctx.profile.role === "customer" ? `/${locale}/account/orders` : `/${locale}/admin`;
  const next = safeNext(typeof sp.next === "string" ? sp.next : null, fallback);
  const t = await getTranslations("auth");
  return (
    <AuthShell title={t("mfaTitle")} lead={t("mfaLead")}>
      <MfaForm next={next.startsWith(`/${locale}`) ? next : `/${locale}${next}`} />
    </AuthShell>
  );
}

import { setRequestLocale } from "next-intl/server";
import { getTranslations } from "@/i18n/translate-server";
import { AuthShell } from "@/components/auth/auth-shell";
import { RegisterForm } from "@/components/auth/register-form";
import { safeNext } from "@/lib/safe-next";

export async function generateMetadata() {
  const t = await getTranslations("auth");
  return { title: t("registerTitle"), robots: { index: false } };
}

export default async function RegisterPage({ params, searchParams }: PageProps<"/[locale]/register">) {
  const { locale } = await params;
  setRequestLocale(locale);
  const sp = await searchParams;
  const t = await getTranslations("auth");
  const next = safeNext(typeof sp.next === "string" ? sp.next : null, `/${locale}/account/orders`);
  return (
    <AuthShell title={t("registerTitle")} lead={t("registerLead")}>
      <RegisterForm next={next} />
    </AuthShell>
  );
}

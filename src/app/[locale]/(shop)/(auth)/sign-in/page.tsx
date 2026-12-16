import { setRequestLocale } from "next-intl/server";
import { getTranslations } from "@/i18n/translate-server";
import { AuthShell } from "@/components/auth/auth-shell";
import { SignInForm } from "@/components/auth/sign-in-form";
import { safeNext } from "@/lib/safe-next";

export async function generateMetadata() {
  const t = await getTranslations("auth");
  return { title: t("signInTitle"), robots: { index: false } };
}

export default async function SignInPage({ params, searchParams }: PageProps<"/[locale]/sign-in">) {
  const { locale } = await params;
  setRequestLocale(locale);
  const sp = await searchParams;
  const t = await getTranslations("auth");
  const next = safeNext(typeof sp.next === "string" ? sp.next : null, `/${locale}/account/orders`);
  return (
    <AuthShell title={t("signInTitle")} lead={t("signInLead")}>
      <SignInForm next={next} />
    </AuthShell>
  );
}

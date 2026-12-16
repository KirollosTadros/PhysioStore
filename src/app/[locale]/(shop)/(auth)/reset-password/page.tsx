import { setRequestLocale } from "next-intl/server";
import { getTranslations } from "@/i18n/translate-server";
import { redirect } from "next/navigation";
import { AuthShell } from "@/components/auth/auth-shell";
import { ResetPasswordForm } from "@/components/auth/password-forms";
import { getSessionContext } from "@/lib/server/auth";

export default async function ResetPasswordPage({ params }: PageProps<"/[locale]/reset-password">) {
  const { locale } = await params;
  setRequestLocale(locale);
  if (!(await getSessionContext())) redirect(`/${locale}/forgot-password`);
  const t = await getTranslations("auth");
  return (
    <AuthShell title={t("resetTitle")}>
      <ResetPasswordForm />
    </AuthShell>
  );
}

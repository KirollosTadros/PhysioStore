"use client";
import { useState } from "react";
import { useLocale } from "next-intl";
import { useTranslations } from "@/i18n/translate";
import { Link } from "@/i18n/navigation";
import { getSupabaseBrowserClient } from "@/lib/supabase/browser";
import { TextField, FormAlert } from "@/components/ui/field";
import { Button } from "@/components/ui/button";
import { GoogleButton } from "./google-button";

export function RegisterForm({ next }: { next: string }) {
  const t = useTranslations("auth");
  const locale = useLocale();
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    const errs: Record<string, string> = {};
    if (!fullName.trim()) errs.fullName = t("requiredField");
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) errs.email = t("invalidEmail");
    if (password.length < 8) errs.password = t("weakPassword");
    setErrors(errs);
    setFormError(null);
    if (Object.keys(errs).length) return;
    setBusy(true);
    const { data, error } = await getSupabaseBrowserClient().auth.signUp({
      email: email.trim(),
      password,
      options: {
        data: { full_name: fullName.trim(), language: locale },
        emailRedirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(`/${locale}/account/complete-profile?next=${encodeURIComponent(next)}`)}`,
      },
    });
    setBusy(false);
    if (error) {
      if (error.code === "user_already_exists") setFormError(t("emailTaken"));
      else if (error.code === "weak_password") setErrors({ password: t("weakPassword") });
      else setFormError(t("genericError"));
      return;
    }
    // Supabase returns a user with no identities when the email is already registered.
    if (data.user && data.user.identities && data.user.identities.length === 0) {
      setFormError(t("emailTaken"));
      return;
    }
    setSent(true);
  }

  if (sent) {
    return (
      <div className="rounded-[14px] border border-border bg-surface p-6">
        <h2 className="text-[20px] font-semibold">{t("checkEmailTitle")}</h2>
        <p className="mt-2 text-muted">{t("checkEmailBody", { email: email.trim() })}</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <GoogleButton next={next} />
      <div className="flex items-center gap-3 text-[14px] text-muted">
        <span className="h-px flex-1 bg-border" />
        {t("or")}
        <span className="h-px flex-1 bg-border" />
      </div>
      <form onSubmit={onSubmit} className="space-y-5" noValidate>
        {formError && <FormAlert>{formError}</FormAlert>}
        <TextField label={t("fullName")} autoComplete="name" required value={fullName} onChange={(e) => setFullName(e.target.value)} error={errors.fullName} />
        <TextField label={t("email")} type="email" autoComplete="email" inputMode="email" required value={email} onChange={(e) => setEmail(e.target.value)} error={errors.email} dir="ltr" />
        <TextField label={t("password")} type="password" autoComplete="new-password" required value={password} onChange={(e) => setPassword(e.target.value)} error={errors.password} hint={t("passwordHint")} dir="ltr" />
        <Button type="submit" size="lg" className="w-full" disabled={busy}>
          {t("registerButton")}
        </Button>
      </form>
      <p className="text-center text-[15px] text-muted">
        {t("haveAccount")}{" "}
        <Link href={`/sign-in?next=${encodeURIComponent(next)}`} className="font-semibold text-primary hover:underline underline-offset-4">
          {t("signInButton")}
        </Link>
      </p>
    </div>
  );
}

"use client";
import { useRouter } from "@/i18n/navigation";
import { useState } from "react";
import { useLocale } from "next-intl";
import { useTranslations } from "@/i18n/translate";
import { Link } from "@/i18n/navigation";
import { getSupabaseBrowserClient } from "@/lib/supabase/browser";
import { TextField, FormAlert } from "@/components/ui/field";
import { Button } from "@/components/ui/button";

export function ForgotPasswordForm() {
  const t = useTranslations("auth");
  const locale = useLocale();
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  return (
    <form
      className="space-y-5"
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        await getSupabaseBrowserClient().auth.resetPasswordForEmail(email.trim(), {
          redirectTo: `${window.location.origin}/auth/callback?next=/${locale}/reset-password`,
        });
        setBusy(false);
        setSent(true); // Same message whether or not the account exists.
      }}
    >
      {sent && <FormAlert tone="success">{t("resetSent", { email: email.trim() })}</FormAlert>}
      <TextField label={t("email")} type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} dir="ltr" />
      <Button type="submit" size="lg" className="w-full" disabled={busy || !email}>
        {t("sendReset")}
      </Button>
      <p className="text-center">
        <Link href="/sign-in" className="inline-flex min-h-11 items-center font-semibold text-primary hover:underline underline-offset-4">
          {t("signInButton")}
        </Link>
      </p>
    </form>
  );
}

export function ResetPasswordForm() {
  const t = useTranslations("auth");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const router = useRouter();
  return (
    <form
      className="space-y-5"
      onSubmit={async (e) => {
        e.preventDefault();
        if (password.length < 8) return setError(t("weakPassword"));
        const { error: err } = await getSupabaseBrowserClient().auth.updateUser({ password });
        if (err) return setError(t("genericError"));
        setDone(true);
        window.setTimeout(() => router.push("/account/orders"), 1200);
      }}
    >
      {done && <FormAlert tone="success">{t("passwordSaved")}</FormAlert>}
      <TextField label={t("newPassword")} type="password" autoComplete="new-password" required value={password} onChange={(e) => setPassword(e.target.value)} error={error} hint={t("passwordHint")} dir="ltr" />
      <Button type="submit" size="lg" className="w-full">
        {t("savePassword")}
      </Button>
    </form>
  );
}

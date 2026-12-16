"use client";
import { useState } from "react";
import { useLocale } from "next-intl";
import { useTranslations } from "@/i18n/translate";
import { Link, useRouter } from "@/i18n/navigation";
import { getSupabaseBrowserClient } from "@/lib/supabase/browser";
import { TextField, FormAlert } from "@/components/ui/field";
import { Button } from "@/components/ui/button";
import { GoogleButton } from "./google-button";

export function SignInForm({ next }: { next: string }) {
  const t = useTranslations("auth");
  const locale = useLocale();
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [unconfirmed, setUnconfirmed] = useState(false);
  const [info, setInfo] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setInfo(null);
    setUnconfirmed(false);
    setBusy(true);
    const supabase = getSupabaseBrowserClient();
    const { error: err } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    if (err) {
      setBusy(false);
      if (err.code === "email_not_confirmed") {
        setUnconfirmed(true);
        setError(t("emailNotConfirmed"));
      } else if (err.code === "invalid_credentials" || err.status === 400) setError(t("invalidCredentials"));
      else setError(t("genericError"));
      return;
    }
    const { data: aal } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
    if (aal && aal.nextLevel === "aal2" && aal.currentLevel !== "aal2") {
      router.replace(`/mfa?next=${encodeURIComponent(next)}`);
    } else {
      // Full navigation so the server sees the new session cookie.
      window.location.assign(next.startsWith(`/${locale}`) ? next : `/${locale}${next}`);
    }
  }

  async function resend() {
    await getSupabaseBrowserClient().auth.resend({
      type: "signup",
      email: email.trim(),
      options: { emailRedirectTo: `${window.location.origin}/auth/callback?next=/${locale}/account/complete-profile` },
    });
    setInfo(t("verificationResent"));
  }

  return (
    <div className="space-y-6">
      <form onSubmit={onSubmit} className="space-y-5" noValidate>
        {error && (
          <FormAlert>
            {error}
            {unconfirmed && (
              <button type="button" onClick={resend} className="ms-2 underline underline-offset-4">
                {t("resendVerification")}
              </button>
            )}
          </FormAlert>
        )}
        {info && <FormAlert tone="success">{info}</FormAlert>}
        <TextField label={t("email")} type="email" autoComplete="email" inputMode="email" required value={email} onChange={(e) => setEmail(e.target.value)} dir="ltr" />
        <TextField label={t("password")} type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} dir="ltr" />
        <div className="flex justify-end">
          <Link href="/forgot-password" className="inline-flex min-h-11 items-center text-[15px] font-semibold text-primary hover:underline underline-offset-4">
            {t("forgot")}
          </Link>
        </div>
        <Button type="submit" size="lg" className="w-full" disabled={busy || !email || !password}>
          {t("signInButton")}
        </Button>
      </form>
      <div className="flex items-center gap-3 text-[14px] text-muted">
        <span className="h-px flex-1 bg-border" />
        {t("or")}
        <span className="h-px flex-1 bg-border" />
      </div>
      <GoogleButton next={next} />
      <p className="text-center text-[15px] text-muted">
        {t("noAccount")}{" "}
        <Link href={`/register?next=${encodeURIComponent(next)}`} className="font-semibold text-primary hover:underline underline-offset-4">
          {t("createAccount")}
        </Link>
      </p>
    </div>
  );
}

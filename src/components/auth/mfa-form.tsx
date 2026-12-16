"use client";
import { useEffect, useState } from "react";
import { useTranslations } from "@/i18n/translate";
import { getSupabaseBrowserClient } from "@/lib/supabase/browser";
import { TextField, FormAlert } from "@/components/ui/field";
import { Button } from "@/components/ui/button";
import { westernDigits } from "@/lib/digits";

type Mode = { kind: "loading" } | { kind: "verify"; factorId: string } | { kind: "enroll"; factorId: string; qr: string; secret: string };

export function MfaForm({ next }: { next: string }) {
  const t = useTranslations("auth");
  const [mode, setMode] = useState<Mode>({ kind: "loading" });
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    (async () => {
      const supabase = getSupabaseBrowserClient();
      const { data } = await supabase.auth.mfa.listFactors();
      const verified = data?.totp?.find((f: { status: string }) => f.status === "verified");
      if (verified) return setMode({ kind: "verify", factorId: verified.id });
      // Remove half-finished enrolments, then start a new one.
      for (const f of data?.all ?? []) if (f.status !== "verified") await supabase.auth.mfa.unenroll({ factorId: f.id });
      const { data: enrolled, error: err } = await supabase.auth.mfa.enroll({ factorType: "totp", friendlyName: `PhysioStore ${Date.now()}` });
      if (err || !enrolled) return setError(t("genericError"));
      setMode({ kind: "enroll", factorId: enrolled.id, qr: enrolled.totp.qr_code, secret: enrolled.totp.secret });
    })();
  }, [t]);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (mode.kind === "loading") return;
    setBusy(true);
    setError(null);
    const { error: err } = await getSupabaseBrowserClient().auth.mfa.challengeAndVerify({ factorId: mode.factorId, code: code.trim() });
    setBusy(false);
    if (err) return setError(t("mfaInvalid"));
    window.location.assign(next);
  }

  return (
    <form onSubmit={onSubmit} className="space-y-5">
      {error && <FormAlert>{error}</FormAlert>}
      {mode.kind === "enroll" && (
        <div className="rounded-[14px] border border-border bg-surface p-5">
          <p className="font-semibold">{t("mfaSetupTitle")}</p>
          <p className="mt-1 text-[15px] text-muted">{t("mfaSetupLead")}</p>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={mode.qr} alt="" className="mx-auto mt-4 h-44 w-44" />
          <p className="mt-3 text-[13px] text-muted">{t("mfaSecret")}</p>
          <code className="mt-1 block break-all rounded-[8px] bg-background px-3 py-2 text-[14px]" dir="ltr">
            {mode.secret}
          </code>
        </div>
      )}
      <TextField
        label={t("mfaCode")}
        inputMode="numeric"
        autoComplete="one-time-code"
        pattern="[0-9]{6}"
        maxLength={6}
        required
        value={code}
        onChange={(e) => setCode(westernDigits(e.target.value).replace(/\D/g, ""))}
        dir="ltr"
        className="text-center text-[22px] tracking-[0.3em]"
        disabled={mode.kind === "loading"}
      />
      <Button type="submit" size="lg" className="w-full" disabled={busy || code.length !== 6}>
        {t("mfaVerify")}
      </Button>
    </form>
  );
}

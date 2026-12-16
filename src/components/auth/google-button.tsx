"use client";
import { useState } from "react";
import { useLocale } from "next-intl";
import { useTranslations } from "@/i18n/translate";
import { getSupabaseBrowserClient } from "@/lib/supabase/browser";
import { buttonClasses } from "@/components/ui/button";
import { FormAlert } from "@/components/ui/field";

export function GoogleButton({ next }: { next: string }) {
  const t = useTranslations("auth");
  const locale = useLocale();
  const [error, setError] = useState<string | null>(null);
  return (
    <div className="space-y-3">
      <button
        type="button"
        className={buttonClasses("secondary", "lg", "w-full")}
        onClick={async () => {
          setError(null);
          const redirectTo = `${window.location.origin}/auth/callback?next=${encodeURIComponent(`/${locale}/account/complete-profile?next=${encodeURIComponent(next)}`)}`;
          const { error: err } = await getSupabaseBrowserClient().auth.signInWithOAuth({ provider: "google", options: { redirectTo } });
          if (err) setError(err.message.toLowerCase().includes("not enabled") ? t("googleUnavailable") : t("genericError"));
        }}
      >
        <svg viewBox="0 0 24 24" className="h-5 w-5" aria-hidden="true">
          <path fill="#4285F4" d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.4h6.5a5.6 5.6 0 0 1-2.4 3.6v3h3.9c2.3-2.1 3.5-5.2 3.5-8.7Z" />
          <path fill="#34A853" d="M12 24c3.2 0 6-1.1 8-2.9l-3.9-3c-1.1.7-2.5 1.2-4.1 1.2-3.1 0-5.8-2.1-6.7-5H1.3v3.1A12 12 0 0 0 12 24Z" />
          <path fill="#FBBC05" d="M5.3 14.3a7.2 7.2 0 0 1 0-4.6V6.6H1.3a12 12 0 0 0 0 10.8l4-3.1Z" />
          <path fill="#EA4335" d="M12 4.8c1.8 0 3.3.6 4.6 1.8l3.4-3.4A12 12 0 0 0 1.3 6.6l4 3.1c.9-2.9 3.6-4.9 6.7-4.9Z" />
        </svg>
        {t("google")}
      </button>
      {error && <FormAlert>{error}</FormAlert>}
    </div>
  );
}

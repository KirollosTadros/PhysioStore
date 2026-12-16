"use client";
import { useState, type ReactNode } from "react";
import { useRouter } from "@/i18n/navigation";
import { getSupabaseBrowserClient } from "@/lib/supabase/browser";

export function SignOutButton({ className, children }: { className?: string; children: ReactNode }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  return (
    <button
      type="button"
      disabled={busy}
      className={className}
      onClick={async () => {
        setBusy(true);
        await getSupabaseBrowserClient().auth.signOut();
        // refresh() re-renders server components without the session.
        router.replace("/");
        router.refresh();
      }}
    >
      {children}
    </button>
  );
}

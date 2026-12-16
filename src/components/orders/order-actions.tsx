"use client";
import { useState } from "react";
import { useTranslations } from "@/i18n/translate";
import { useRouter } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { FormAlert } from "@/components/ui/field";

async function post(url: string, body?: unknown) {
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
  });
  const json = await res.json().catch(() => ({}));
  return { ok: res.ok, code: json?.error?.code as string | undefined };
}

function useAction() {
  const router = useRouter();
  const t = useTranslations("quote");
  const tc = useTranslations("common");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const run = async (url: string, body?: unknown) => {
    setBusy(true);
    setError(null);
    const r = await post(url, body);
    setBusy(false);
    if (!r.ok) {
      if (r.code === "QUOTE_EXPIRED") setError(t("expiredTitle"));
      else if (r.code === "QUOTE_REPLACED") setError(t("replacedBody"));
      else setError(tc("errorBody"));
    }
    router.refresh();
  };
  return { busy, error, run };
}

export function QuoteActions({ quoteId, termsLabel }: { quoteId: string; termsLabel: string }) {
  const t = useTranslations("quote");
  const { busy, error, run } = useAction();
  return (
    <div className="space-y-3">
      {error && <FormAlert>{error}</FormAlert>}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <Button size="lg" className="sm:min-w-[240px]" disabled={busy} onClick={() => run(`/api/v1/quotes/${quoteId}/accept`)}>
          {t("accept")}
        </Button>
        <ConfirmDialog
          title={t("declineConfirmTitle")}
          body={t("declineConfirmBody")}
          confirmLabel={t("declineConfirm")}
          cancelLabel={t("keep")}
          danger
          onConfirm={() => run(`/api/v1/quotes/${quoteId}/decline`)}
          trigger={(open) => (
            <Button variant="ghost" size="lg" disabled={busy} onClick={open} className="text-ink underline decoration-border-input underline-offset-4 hover:bg-danger-bg hover:text-danger-fg">
              {t("decline")}
            </Button>
          )}
        />
      </div>
      <p className="text-[14px] text-muted">{termsLabel}</p>
    </div>
  );
}

export function RequoteButton({ orderId }: { orderId: string }) {
  const t = useTranslations("quote");
  const { busy, error, run } = useAction();
  return (
    <div className="space-y-3">
      {error && <FormAlert>{error}</FormAlert>}
      <Button size="lg" disabled={busy} onClick={() => run(`/api/v1/orders/${orderId}/requote`)}>
        {t("requote")}
      </Button>
    </div>
  );
}

export function CancelOrderButton({ orderId }: { orderId: string }) {
  const t = useTranslations("account");
  const { busy, error, run } = useAction();
  return (
    <div className="space-y-3">
      {error && <FormAlert>{error}</FormAlert>}
      <ConfirmDialog
        title={t("cancelTitle")}
        body={t("cancelBody")}
        confirmLabel={t("cancelConfirm")}
        cancelLabel={t("keepOrder")}
        danger
        onConfirm={() => run(`/api/v1/orders/${orderId}/cancel`, {})}
        trigger={(open) => (
          <Button variant="danger" disabled={busy} onClick={open}>
            {t("cancelOrder")}
          </Button>
        )}
      />
    </div>
  );
}

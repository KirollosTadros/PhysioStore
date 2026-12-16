"use client";
import { useState } from "react";
import { useTranslations } from "@/i18n/translate";
import { useRouter } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { FormAlert, inputClasses } from "@/components/ui/field";
import { api } from "@/components/account/api";
import type { OrderStatus } from "@/lib/orders/status";
import { cn } from "@/lib/utils";

/** The next fulfilment step staff can take from each status (section 4). */
const NEXT: Partial<Record<OrderStatus, ("checking" | "unavailable" | "preparing" | "shipped" | "delivered")[]>> = {
  requested: ["checking"],
  checking: ["unavailable"],
  expired: ["checking"],
  accepted: ["preparing"],
  preparing: ["shipped"],
  shipped: ["delivered"],
};

function useRun() {
  const router = useRouter();
  const t = useTranslations("admin.orderActions");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const run = async (url: string, body?: unknown) => {
    setBusy(true);
    setError(null);
    const r = await api(url, "POST", body ?? {});
    setBusy(false);
    if (!r.ok) setError(r.code === "INVALID_STATUS" ? t("invalidStatus") : r.code === "FORBIDDEN" ? t("forbidden") : t("failed"));
    router.refresh();
    return r.ok;
  };
  return { busy, error, run };
}

export function StatusActions({ orderId, status, isAdmin, paymentStatus }: { orderId: string; status: OrderStatus; isAdmin: boolean; paymentStatus: string }) {
  const t = useTranslations("admin.orderActions");
  const { busy, error, run } = useRun();
  const [reason, setReason] = useState("");
  const next = NEXT[status] ?? [];
  // Staff cancel before a quote; only admins cancel accepted or preparing orders.
  const canCancel = status === "requested" || status === "checking" || (isAdmin && (status === "accepted" || status === "preparing"));
  const canRecordCash = ["accepted", "preparing", "shipped", "delivered"].includes(status) && paymentStatus !== "paid";

  if (!next.length && !canCancel && !canRecordCash) return <p className="text-[14px] text-muted">{t("noActions")}</p>;

  return (
    <div className="space-y-3">
      {error && <FormAlert>{error}</FormAlert>}
      <div className="flex flex-wrap gap-2">
        {next.map((s) => (
          <ConfirmDialog
            key={s}
            title={t(`confirm.${s}`)}
            body={t(`confirmBody.${s}`)}
            confirmLabel={t(`to.${s}`)}
            cancelLabel={t("keep")}
            danger={s === "unavailable"}
            onConfirm={() => run(`/api/v1/admin/orders/${orderId}/status`, { status: s }).then(() => undefined)}
            trigger={(open) => (
              <Button variant={s === "unavailable" ? "danger" : "primary"} disabled={busy} onClick={open}>
                {t(`to.${s}`)}
              </Button>
            )}
          />
        ))}
        {canRecordCash && (
          <ConfirmDialog
            title={t("cashTitle")}
            body={t("cashBody")}
            confirmLabel={t("recordCash")}
            cancelLabel={t("keep")}
            onConfirm={() => run(`/api/v1/admin/orders/${orderId}/payments`, {}).then(() => undefined)}
            trigger={(open) => (
              <Button variant="secondary" disabled={busy} onClick={open}>
                {t("recordCash")}
              </Button>
            )}
          />
        )}
      </div>
      {canCancel && (
        <details className="rounded-[10px] border border-border p-3">
          <summary className="cursor-pointer text-[14px] font-semibold text-danger-fg">{t("cancelOrder")}</summary>
          <div className="mt-3 space-y-2">
            <label className="block text-[13px] font-semibold text-ink" htmlFor={`cancel-${orderId}`}>
              {t("cancelReason")}
            </label>
            <input id={`cancel-${orderId}`} className={cn(inputClasses, "h-11")} value={reason} maxLength={500} onChange={(e) => setReason(e.target.value)} />
            <Button variant="danger" disabled={busy || !reason.trim()} onClick={() => run(`/api/v1/admin/orders/${orderId}/cancel`, { reason: reason.trim() })}>
              {t("cancelConfirm")}
            </Button>
          </div>
        </details>
      )}
    </div>
  );
}

export function NoteForm({ orderId }: { orderId: string }) {
  const t = useTranslations("admin.orderActions");
  const { busy, error, run } = useRun();
  const [note, setNote] = useState("");
  return (
    <form
      className="space-y-2"
      onSubmit={async (e) => {
        e.preventDefault();
        if (!note.trim()) return;
        if (await run(`/api/v1/admin/orders/${orderId}/notes`, { note: note.trim() })) setNote("");
      }}
    >
      {error && <FormAlert>{error}</FormAlert>}
      <label htmlFor={`note-${orderId}`} className="sr-only">
        {t("addNote")}
      </label>
      <textarea id={`note-${orderId}`} className={cn(inputClasses, "min-h-20 py-2.5")} placeholder={t("notePlaceholder")} value={note} maxLength={2000} onChange={(e) => setNote(e.target.value)} />
      <Button type="submit" variant="secondary" size="sm" disabled={busy || !note.trim()}>
        {t("addNote")}
      </Button>
    </form>
  );
}

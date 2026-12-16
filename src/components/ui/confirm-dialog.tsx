"use client";
import { useId, type ReactNode } from "react";
import { Button } from "./button";

/** Accessible confirmation using the native <dialog> (focus trap, Esc to close). */
export function ConfirmDialog({
  trigger,
  title,
  body,
  confirmLabel,
  cancelLabel,
  onConfirm,
  onCancel,
  danger,
}: {
  trigger: (open: () => void) => ReactNode;
  title: string;
  body: string;
  confirmLabel: string;
  cancelLabel: string;
  onConfirm: () => void | Promise<void>;
  /** Called when the dialog closes without confirming (button or Esc). */
  onCancel?: () => void;
  danger?: boolean;
}) {
  const id = useId();
  const dialog = () => document.getElementById(id) as HTMLDialogElement | null;
  return (
    <>
      {trigger(() => dialog()?.showModal())}
      <dialog
        id={id}
        aria-labelledby={`${id}-title`}
        onCancel={() => onCancel?.()}
        className="m-auto w-[min(92vw,420px)] rounded-[14px] bg-surface p-0 shadow-menu backdrop:bg-ink/40"
      >
        <div className="p-6">
          <h2 id={`${id}-title`} className="text-[20px] font-semibold">
            {title}
          </h2>
          <p className="mt-2 text-muted">{body}</p>
          <div className="mt-6 flex flex-wrap justify-end gap-3">
            <Button
              variant="secondary"
              onClick={() => {
                dialog()?.close();
                onCancel?.();
              }}
              autoFocus
            >
              {cancelLabel}
            </Button>
            <Button
              variant={danger ? "danger" : "primary"}
              onClick={async () => {
                dialog()?.close();
                await onConfirm();
              }}
            >
              {confirmLabel}
            </Button>
          </div>
        </div>
      </dialog>
    </>
  );
}

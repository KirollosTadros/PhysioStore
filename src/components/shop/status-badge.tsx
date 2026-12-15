import { STATUS_TONE, type OrderStatus } from "@/lib/orders/status";
import { cn } from "@/lib/utils";

const toneClasses = {
  info: "bg-info-bg text-info-fg",
  warning: "bg-warning-bg text-warning-fg",
  success: "bg-success-bg text-success-fg",
  danger: "bg-danger-bg text-danger-fg",
  neutral: "bg-neutral-bg text-neutral-fg",
} as const;

/** Always shows a text label; colour is never the only signal. */
export function StatusBadge({ status, label, className }: { status: OrderStatus; label: string; className?: string }) {
  const tone = STATUS_TONE[status];
  return (
    <span
      className={cn("inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[13px] font-semibold", toneClasses[tone], className)}
      data-status={status}
    >
      <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-current" />
      {label}
    </span>
  );
}

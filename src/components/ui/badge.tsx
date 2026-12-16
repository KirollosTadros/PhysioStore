import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export type Tone = "info" | "warning" | "success" | "danger" | "neutral";

const tones: Record<Tone, string> = {
  info: "bg-info-bg text-info-fg",
  warning: "bg-warning-bg text-warning-fg",
  success: "bg-success-bg text-success-fg",
  danger: "bg-danger-bg text-danger-fg",
  neutral: "bg-neutral-bg text-neutral-fg",
};

/** Text label plus a dot; colour is never the only signal. */
export function Badge({ tone, children, className }: { tone: Tone; children: ReactNode; className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-0.5 text-[13px] font-semibold", tones[tone], className)}>
      <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-current" />
      {children}
    </span>
  );
}

export const PRODUCT_STATUS_TONE = { draft: "neutral", published: "success", archived: "warning" } as const satisfies Record<string, Tone>;

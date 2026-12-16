import { cn } from "@/lib/utils";

/** Mark: a joint (circle) with a motion arc, read as "movement restored". Not mirrored in RTL. */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 40 40" aria-hidden="true" className={cn("shrink-0", className)}>
      <rect width="40" height="40" rx="11" fill="#1D4E89" />
      <path d="M11 28.5c2.2-8.6 7.6-14.3 17.5-17" stroke="#E5EDF7" strokeWidth="3.2" strokeLinecap="round" fill="none" />
      <circle cx="12" cy="28" r="4.2" fill="#ffffff" />
      <circle cx="28.4" cy="11.6" r="3.2" fill="#C9973F" />
    </svg>
  );
}

export function Logo({ name, className, inverted = false }: { name: string; className?: string; inverted?: boolean }) {
  return (
    <span className={cn("inline-flex items-center gap-2.5", className)} dir="ltr">
      <LogoMark className="h-9 w-9" />
      <span className={cn("text-[19px] font-semibold leading-none", inverted ? "text-white" : "text-ink")}>
        {name === "PhysioStore" ? (
          <>
            Physio<span className={inverted ? "text-primary-tint" : "text-primary"}>Store</span>
          </>
        ) : (
          name
        )}
      </span>
    </span>
  );
}

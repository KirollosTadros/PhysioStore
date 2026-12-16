import { forwardRef, type ButtonHTMLAttributes } from "react";
import { cn } from "@/lib/utils";

type Variant = "primary" | "secondary" | "ghost" | "accent" | "danger" | "inverted";
type Size = "md" | "lg" | "sm";

export function buttonClasses(variant: Variant = "primary", size: Size = "md", className?: string) {
  return cn(
    "inline-flex items-center justify-center gap-2 rounded-[8px] font-semibold transition-colors duration-150",
    "disabled:cursor-not-allowed disabled:opacity-55 select-none whitespace-nowrap",
    size === "lg" && "min-h-[52px] px-6 text-[16px]",
    size === "md" && "min-h-[44px] px-5 text-[15px]",
    size === "sm" && "min-h-[36px] px-3 text-[14px]",
    variant === "primary" && "bg-primary text-white hover:bg-primary-dark",
    variant === "secondary" && "border border-border-input bg-surface text-ink hover:border-primary hover:text-primary",
    variant === "ghost" && "text-primary hover:bg-primary-tint",
    variant === "accent" && "bg-accent text-ink hover:bg-[#b5862f]",
    variant === "danger" && "border border-danger-fg/40 bg-surface text-danger-fg hover:bg-danger-bg",
    variant === "inverted" && "bg-white text-primary-deep hover:bg-primary-tint",
    className,
  );
}

export const Button = forwardRef<
  HTMLButtonElement,
  ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; size?: Size }
>(function Button({ variant = "primary", size = "md", className, type = "button", ...props }, ref) {
  return <button ref={ref} type={type} className={buttonClasses(variant, size, className)} {...props} />;
});

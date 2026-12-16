import { forwardRef, useId, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from "react";
import { cn } from "@/lib/utils";

export const inputClasses =
  "w-full rounded-[8px] border border-border-input bg-surface px-3.5 text-[16px] text-ink placeholder:text-muted/80 transition-colors focus:border-primary focus:outline-none focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-primary aria-[invalid=true]:border-danger-fg disabled:bg-neutral-bg disabled:text-muted";

interface FieldShellProps {
  label: ReactNode;
  error?: string | null;
  hint?: ReactNode;
  required?: boolean;
  optionalLabel?: string;
  className?: string;
  /** Explicit id for the control (so the label stays linked). */
  id?: string;
  children: (ids: { id: string; describedBy?: string; invalid: boolean }) => ReactNode;
}

export function FieldShell({ label, error, hint, required, optionalLabel, className, id: explicitId, children }: FieldShellProps) {
  const autoId = useId();
  const id = explicitId ?? autoId;
  const hintId = hint ? `${id}-hint` : undefined;
  const errId = error ? `${id}-err` : undefined;
  const describedBy = [hintId, errId].filter(Boolean).join(" ") || undefined;
  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      <label htmlFor={id} className="text-[15px] font-semibold text-ink">
        {label}
        {!required && optionalLabel && <span className="ms-1.5 text-[13px] font-normal text-muted">({optionalLabel})</span>}
      </label>
      {children({ id, describedBy, invalid: !!error })}
      {hint && !error && (
        <p id={hintId} className="text-[13px] text-muted">
          {hint}
        </p>
      )}
      {error && (
        <p id={errId} className="text-[14px] font-medium text-danger-fg" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

type InputProps = InputHTMLAttributes<HTMLInputElement> & { label: ReactNode; error?: string | null; hint?: ReactNode; optionalLabel?: string; wrapperClassName?: string };

export const TextField = forwardRef<HTMLInputElement, InputProps>(function TextField(
  { label, error, hint, optionalLabel, wrapperClassName, className, required, ...props },
  ref,
) {
  return (
    <FieldShell label={label} error={error} hint={hint} required={required} optionalLabel={optionalLabel} className={wrapperClassName} id={props.id}>
      {({ id, describedBy, invalid }) => (
        <input
          ref={ref}
          id={id}
          aria-describedby={describedBy}
          aria-invalid={invalid}
          required={required}
          className={cn(inputClasses, "h-12", className)}
          {...props}
        />
      )}
    </FieldShell>
  );
});

type TextareaProps = TextareaHTMLAttributes<HTMLTextAreaElement> & { label: ReactNode; error?: string | null; hint?: ReactNode; optionalLabel?: string; wrapperClassName?: string };

export const TextAreaField = forwardRef<HTMLTextAreaElement, TextareaProps>(function TextAreaField(
  { label, error, hint, optionalLabel, wrapperClassName, className, required, ...props },
  ref,
) {
  return (
    <FieldShell label={label} error={error} hint={hint} required={required} optionalLabel={optionalLabel} className={wrapperClassName} id={props.id}>
      {({ id, describedBy, invalid }) => (
        <textarea
          ref={ref}
          id={id}
          aria-describedby={describedBy}
          aria-invalid={invalid}
          required={required}
          className={cn(inputClasses, "min-h-28 py-3 leading-relaxed", className)}
          {...props}
        />
      )}
    </FieldShell>
  );
});

type SelectProps = SelectHTMLAttributes<HTMLSelectElement> & { label: ReactNode; error?: string | null; hint?: ReactNode; optionalLabel?: string; wrapperClassName?: string };

export const SelectField = forwardRef<HTMLSelectElement, SelectProps>(function SelectField(
  { label, error, hint, optionalLabel, wrapperClassName, className, required, children, ...props },
  ref,
) {
  return (
    <FieldShell label={label} error={error} hint={hint} required={required} optionalLabel={optionalLabel} className={wrapperClassName} id={props.id}>
      {({ id, describedBy, invalid }) => (
        <select
          ref={ref}
          id={id}
          aria-describedby={describedBy}
          aria-invalid={invalid}
          required={required}
          className={cn(inputClasses, "h-12 pe-9", className)}
          {...props}
        >
          {children}
        </select>
      )}
    </FieldShell>
  );
});

export function FormAlert({ tone = "danger", children }: { tone?: "danger" | "success" | "info" | "warning"; children: ReactNode }) {
  return (
    <div
      role={tone === "danger" ? "alert" : "status"}
      className={cn(
        "rounded-[8px] px-4 py-3 text-[15px] font-medium",
        tone === "danger" && "bg-danger-bg text-danger-fg",
        tone === "success" && "bg-success-bg text-success-fg",
        tone === "info" && "bg-info-bg text-info-fg",
        tone === "warning" && "bg-warning-bg text-warning-fg",
      )}
    >
      {children}
    </div>
  );
}

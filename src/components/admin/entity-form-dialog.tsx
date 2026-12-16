"use client";
import { useId, useState, type ReactNode } from "react";
import { Loader2, X } from "lucide-react";
import { useTranslations } from "@/i18n/translate";
import { useRouter } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { inputClasses } from "@/components/ui/field";
import { cn } from "@/lib/utils";

export type FieldDef =
  | { name: string; label: string; kind: "text"; dir?: "rtl" | "ltr"; required?: boolean; hint?: string; maxLength?: number }
  | { name: string; label: string; kind: "textarea"; dir?: "rtl" | "ltr"; maxLength?: number }
  | { name: string; label: string; kind: "number"; hint?: string }
  | { name: string; label: string; kind: "select"; options: { value: string; label: string }[] }
  | { name: string; label: string; kind: "checkbox" };

type Values = Record<string, string | number | boolean | null>;

/**
 * Small admin create/edit form in a native <dialog>. Sends JSON to `endpoint`,
 * shows field errors from the API beside the fields, then refreshes the page.
 */
export function EntityFormDialog({
  trigger,
  title,
  fields,
  initial,
  endpoint,
  method,
  columns = 1,
  onSaved,
}: {
  trigger: (open: () => void) => ReactNode;
  title: string;
  fields: FieldDef[];
  initial: Values;
  endpoint: string;
  method: "POST" | "PATCH";
  columns?: 1 | 2;
  onSaved?: () => void;
}) {
  const t = useTranslations("admin.form");
  const router = useRouter();
  const [values, setValues] = useState<Values>(initial);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [general, setGeneral] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const titleId = useId();
  const base = useId();
  const dialogId = `${base}-dialog`;
  const dialog = () => document.getElementById(dialogId) as HTMLDialogElement | null;

  function open() {
    setValues(initial);
    setErrors({});
    setGeneral(null);
    dialog()?.showModal();
  }

  const message = (field: string, code: string) =>
    code === "taken" ? t("slugTaken") : code === "slug" || field === "slug" ? t("slugInvalid") : code === "twoLevels" ? t("twoLevels") : t("required");

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const missing: Record<string, string> = {};
    for (const f of fields) if (f.kind === "text" && f.required && !String(values[f.name] ?? "").trim()) missing[f.name] = t("required");
    if (Object.keys(missing).length) {
      setErrors(missing);
      document.getElementById(`${base}-${Object.keys(missing)[0]}`)?.focus();
      return;
    }
    setBusy(true);
    setGeneral(null);
    try {
      const body: Values = {};
      for (const f of fields) {
        const v = values[f.name];
        body[f.name] = f.kind === "number" ? (v === "" || v == null ? 0 : Number(v)) : f.kind === "select" ? (v ? v : null) : v;
      }
      const res = await fetch(endpoint, { method, headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        const fe = (json?.error?.fields ?? {}) as Record<string, string>;
        if (Object.keys(fe).length) {
          setErrors(Object.fromEntries(Object.entries(fe).map(([k, v]) => [k, message(k, v)])));
          const first = Object.keys(fe)[0];
          document.getElementById(`${base}-${first}`)?.focus();
        } else setGeneral(t("generic"));
        return;
      }
      dialog()?.close();
      onSaved?.();
      router.refresh();
    } catch {
      setGeneral(t("generic"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      {trigger(open)}
      <dialog id={dialogId} aria-labelledby={titleId} className="m-auto max-h-[92dvh] w-[min(94vw,640px)] max-w-none overflow-y-auto rounded-[16px] bg-surface p-0 shadow-menu backdrop:bg-ink/45">
        <form onSubmit={submit} noValidate>
          <div className="flex items-center justify-between border-b border-border px-5 py-3.5">
            <h2 id={titleId} className="text-[19px] font-semibold">
              {title}
            </h2>
            <button type="button" onClick={() => dialog()?.close()} className="grid h-10 w-10 place-items-center rounded-full hover:bg-neutral-bg" aria-label={t("cancel")}>
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>
          <div className={cn("grid gap-4 px-5 py-5", columns === 2 && "sm:grid-cols-2")}>
            {fields.map((f) => {
              const id = `${base}-${f.name}`;
              const err = errors[f.name];
              const errId = `${id}-err`;
              const hint = "hint" in f ? f.hint : undefined;
              const set = (v: string | boolean) => {
                setValues((s) => ({ ...s, [f.name]: v }));
                if (err) setErrors((e) => ({ ...e, [f.name]: "" }));
              };
              if (f.kind === "checkbox") {
                return (
                  <label key={f.name} className={cn("flex min-h-11 cursor-pointer items-center gap-3 text-[15px] font-medium", columns === 2 && "sm:col-span-2")}>
                    <input id={id} type="checkbox" checked={!!values[f.name]} onChange={(e) => set(e.target.checked)} className="h-5 w-5 accent-[var(--color-primary)]" />
                    {f.label}
                  </label>
                );
              }
              const wide = f.kind === "textarea" || (f.kind === "select" && columns === 2);
              return (
                <div key={f.name} className={cn("flex flex-col gap-1.5", wide && columns === 2 && "sm:col-span-2")}>
                  <label htmlFor={id} className="text-[15px] font-semibold">
                    {f.label}
                  </label>
                  {f.kind === "textarea" ? (
                    <textarea id={id} dir={f.dir} rows={3} maxLength={f.maxLength} value={String(values[f.name] ?? "")} onChange={(e) => set(e.target.value)} aria-invalid={!!err} aria-describedby={err ? errId : undefined} className={cn(inputClasses, "py-2.5")} />
                  ) : f.kind === "select" ? (
                    <select id={id} value={String(values[f.name] ?? "")} onChange={(e) => set(e.target.value)} aria-invalid={!!err} aria-describedby={err ? errId : undefined} className={cn(inputClasses, "h-12")}>
                      {f.options.map((o) => (
                        <option key={o.value} value={o.value}>
                          {o.label}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <input
                      id={id}
                      dir={f.kind === "text" ? f.dir : "ltr"}
                      inputMode={f.kind === "number" ? "numeric" : undefined}
                      maxLength={f.kind === "text" ? f.maxLength : 5}
                      value={String(values[f.name] ?? "")}
                      onChange={(e) => set(f.kind === "number" ? e.target.value.replace(/[^\d]/g, "") : f.name === "slug" ? e.target.value.toLowerCase() : e.target.value)}
                      aria-invalid={!!err}
                      aria-describedby={[hint && !err ? `${id}-hint` : null, err ? errId : null].filter(Boolean).join(" ") || undefined}
                      className={cn(inputClasses, "h-12")}
                    />
                  )}
                  {hint && !err && <p id={`${id}-hint`} className="text-[13px] text-muted">{hint}</p>}
                  {err && <p id={errId} role="alert" className="text-[14px] font-medium text-danger-fg">{err}</p>}
                </div>
              );
            })}
          </div>
          {general && <p role="alert" className="mx-5 mb-4 rounded-[8px] bg-danger-bg px-3 py-2 text-[14px] font-medium text-danger-fg">{general}</p>}
          <div className="flex justify-end gap-2 border-t border-border px-5 py-3.5">
            <Button type="button" variant="secondary" onClick={() => dialog()?.close()}>
              {t("cancel")}
            </Button>
            <Button type="submit" disabled={busy}>
              {busy && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
              {busy ? t("saving") : t("save")}
            </Button>
          </div>
        </form>
      </dialog>
    </>
  );
}

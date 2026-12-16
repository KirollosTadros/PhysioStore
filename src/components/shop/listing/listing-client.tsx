"use client";
import { createContext, useCallback, useContext, useEffect, useId, useRef, useState, useTransition, type ReactNode } from "react";
import { useSearchParams } from "next/navigation";
import { SlidersHorizontal, X } from "lucide-react";
import { useLocale } from "next-intl";
import { useTranslations } from "@/i18n/translate";
import { usePathname, useRouter } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { inputClasses } from "@/components/ui/field";
import { cn } from "@/lib/utils";
import { formatNumber } from "@/lib/digits";

/* -------------------------------------------------------------------------- */
/* Navigation context: one transition for filters, sort and chips, so the     */
/* results can dim while the server renders the next page.                    */
/* -------------------------------------------------------------------------- */

interface ListingNav {
  pending: boolean;
  /** Apply changes to the current query. `null` removes a key. Resets the page. */
  update: (changes: Record<string, string | null>, pathname?: string) => void;
}

const Ctx = createContext<ListingNav | null>(null);
const useListing = () => {
  const v = useContext(Ctx);
  if (!v) throw new Error("ListingProvider missing");
  return v;
};

export function ListingProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [pending, start] = useTransition();
  const update = useCallback<ListingNav["update"]>(
    (changes, nextPath) => {
      const next = new URLSearchParams(params.toString());
      for (const [k, v] of Object.entries(changes)) {
        if (v == null || v === "") next.delete(k);
        else next.set(k, v);
      }
      next.delete("page");
      const qs = next.toString();
      start(() => router.push(`${nextPath ?? pathname}${qs ? `?${qs}` : ""}`, { scroll: false }));
    },
    [params, pathname, router],
  );
  return <Ctx.Provider value={{ pending, update }}>{children}</Ctx.Provider>;
}

export function ResultsRegion({ children, label }: { children: ReactNode; label: string }) {
  const { pending } = useListing();
  return (
    <section aria-label={label} aria-busy={pending} className={cn("transition-opacity duration-150", pending && "pointer-events-none opacity-50")}>
      {children}
    </section>
  );
}

/* -------------------------------------------------------------------------- */
/* Sort                                                                        */
/* -------------------------------------------------------------------------- */

export function SortSelect({ value, options, label, className }: { value: string; options: { value: string; label: string }[]; label: string; className?: string }) {
  const { update } = useListing();
  const id = useId();
  return (
    <div className={cn("flex items-center gap-2", className)}>
      <label htmlFor={id} className="hidden text-[14px] font-medium text-muted sm:inline">
        {label}
      </label>
      <select
        id={id}
        aria-label={label}
        value={value}
        onChange={(e) => update({ sort: e.target.value })}
        className={cn(inputClasses, "h-11 w-full min-w-0 cursor-pointer pe-9 text-[15px] font-medium sm:w-auto")}
      >
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Active filter chips                                                         */
/* -------------------------------------------------------------------------- */

export function FilterChip({ label, removeLabel, changes, pathname }: { label: string; removeLabel: string; changes: Record<string, null>; pathname?: string }) {
  const { update } = useListing();
  return (
    <button
      type="button"
      onClick={() => update(changes, pathname)}
      aria-label={removeLabel}
      className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-primary/30 bg-primary-tint ps-3 pe-2 text-[14px] font-medium text-primary-deep transition-colors hover:border-primary hover:bg-white"
    >
      {label}
      <X className="h-4 w-4" aria-hidden="true" />
    </button>
  );
}

export function ClearFilters({ label, changes, pathname }: { label: string; changes: Record<string, null>; pathname?: string }) {
  const { update } = useListing();
  return (
    <button type="button" onClick={() => update(changes, pathname)} className="min-h-9 px-1 text-[14px] font-semibold text-primary underline-offset-4 hover:underline">
      {label}
    </button>
  );
}

/* -------------------------------------------------------------------------- */
/* Filter panel                                                                */
/* -------------------------------------------------------------------------- */

export interface FilterOption {
  value: string;
  label: string;
  /** Category options can carry a path instead of a query value. */
  href?: string;
  depth?: 0 | 1;
}

export interface FilterGroup {
  name: "category" | "bodyPart" | "brand";
  legend: string;
  anyLabel: string;
  anyHref?: string;
  value: string;
  options: FilterOption[];
}

interface Draft {
  category: string;
  bodyPart: string;
  brand: string;
  minPrice: string;
  maxPrice: string;
  categoryPath?: string;
}

const isDesktop = () => typeof window !== "undefined" && window.matchMedia("(min-width: 1024px)").matches;

export function FilterPanel({
  groups,
  minPrice,
  maxPrice,
  activeCount,
}: {
  groups: FilterGroup[];
  minPrice: string;
  maxPrice: string;
  activeCount: number;
}) {
  const t = useTranslations("listing");
  const tc = useTranslations("common");
  const locale = useLocale();
  const { update, pending } = useListing();
  const [open, setOpen] = useState(false);
  const [priceError, setPriceError] = useState<string | null>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const openerRef = useRef<HTMLButtonElement>(null);
  const titleId = useId();

  const initial = (): Draft => ({
    category: groups.find((g) => g.name === "category")?.value ?? "",
    bodyPart: groups.find((g) => g.name === "bodyPart")?.value ?? "",
    brand: groups.find((g) => g.name === "brand")?.value ?? "",
    minPrice,
    maxPrice,
  });
  const [draft, setDraft] = useState<Draft>(initial);
  // Re-sync when the URL changes (chips, back button).
  const key = JSON.stringify([groups.map((g) => g.value), minPrice, maxPrice]);
  const [seenKey, setSeenKey] = useState(key);
  if (seenKey !== key) {
    setSeenKey(key);
    setDraft(initial());
  }

  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    headingRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  function close() {
    setOpen(false);
    openerRef.current?.focus();
  }

  function validPrice(d: Draft) {
    const lo = d.minPrice ? Number(d.minPrice) : null;
    const hi = d.maxPrice ? Number(d.maxPrice) : null;
    if (lo != null && hi != null && hi < lo) {
      setPriceError(t("priceInvalid"));
      return false;
    }
    setPriceError(null);
    return true;
  }

  function apply(d: Draft) {
    if (!validPrice(d)) return false;
    update(
      {
        category: d.categoryPath ? null : d.category || null,
        bodyPart: d.bodyPart || null,
        brand: d.brand || null,
        minPrice: d.minPrice || null,
        maxPrice: d.maxPrice || null,
      },
      d.categoryPath,
    );
    return true;
  }

  function choose(group: FilterGroup, option: FilterOption | null) {
    const next: Draft = { ...draft, [group.name]: option?.value ?? "" };
    if (group.name === "category") next.categoryPath = option ? option.href : group.anyHref;
    setDraft(next);
    if (isDesktop()) apply(next);
  }

  return (
    <>
      <button
        ref={openerRef}
        type="button"
        onClick={() => setOpen(true)}
        aria-haspopup="dialog"
        className="inline-flex h-11 items-center gap-2 rounded-full border border-border-input bg-surface px-4 text-[15px] font-semibold text-ink hover:border-primary lg:hidden"
      >
        <SlidersHorizontal className="h-4 w-4 text-primary" aria-hidden="true" />
        {t("filters")}
        {activeCount > 0 && <span className="grid h-5 min-w-5 place-items-center rounded-full bg-primary px-1.5 text-[12px] text-white tabular-nums">{formatNumber(activeCount, locale)}</span>}
      </button>

      {open && <div className="fixed inset-0 z-40 bg-ink/40 lg:hidden" aria-hidden="true" onClick={close} />}

      <div
        role={open ? "dialog" : undefined}
        aria-modal={open ? true : undefined}
        aria-labelledby={titleId}
        className={cn(
          "lg:block",
          open
            ? "fixed inset-x-0 bottom-0 top-12 z-50 flex flex-col rounded-t-[20px] bg-surface shadow-menu lg:static lg:rounded-none lg:shadow-none"
            : "hidden",
        )}
      >
        <div className="flex items-center justify-between border-b border-border px-5 py-3 lg:hidden">
          <h2 id={titleId} ref={headingRef} tabIndex={-1} className="text-[19px] font-semibold outline-none">
            {t("filters")}
          </h2>
          <button type="button" onClick={close} className="grid h-11 w-11 place-items-center rounded-full hover:bg-neutral-bg" aria-label={tc("close")}>
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>
        <h2 className="sr-only max-lg:hidden">{t("filters")}</h2>

        <form
          className="min-h-0 flex-1 space-y-6 overflow-y-auto px-5 pt-5 lg:overflow-visible lg:p-0"
          onSubmit={(e) => {
            e.preventDefault();
            if (apply(draft)) close();
          }}
        >
          {groups.map((g) => (
            <fieldset key={g.name} className="border-b border-border pb-5 last-of-type:border-0">
              <legend className="mb-2.5 text-[13px] font-semibold uppercase text-muted [html[lang=ar]_&]:normal-case [html[lang=ar]_&]:text-[14px]">{g.legend}</legend>
              <ul className="space-y-0.5">
                <Radio name={g.name} label={g.anyLabel} checked={!draft[g.name]} onChange={() => choose(g, null)} />
                {g.options.map((o) => (
                  <Radio key={o.value} name={g.name} label={o.label} depth={o.depth} checked={draft[g.name] === o.value} onChange={() => choose(g, o)} />
                ))}
              </ul>
            </fieldset>
          ))}

          <fieldset>
            <legend className="mb-2.5 text-[13px] font-semibold uppercase text-muted [html[lang=ar]_&]:normal-case [html[lang=ar]_&]:text-[14px]">{t("price")}</legend>
            <div className="grid grid-cols-2 gap-2">
              <PriceInput label={t("minPrice")} value={draft.minPrice} onChange={(v) => setDraft({ ...draft, minPrice: v })} invalid={!!priceError} />
              <PriceInput label={t("maxPrice")} value={draft.maxPrice} onChange={(v) => setDraft({ ...draft, maxPrice: v })} invalid={!!priceError} />
            </div>
            {priceError && (
              <p role="alert" className="mt-2 text-[14px] font-medium text-danger-fg">
                {priceError}
              </p>
            )}
            <Button type="submit" variant="secondary" size="md" className="mt-3 hidden w-full lg:inline-flex" disabled={pending}>
              {t("applyPrice")}
            </Button>
          </fieldset>

          <div className="sticky bottom-0 -mx-5 flex gap-3 border-t border-border bg-surface px-5 py-3 lg:hidden">
            <Button
              type="button"
              variant="secondary"
              className="flex-1"
              onClick={() => setDraft({ category: "", bodyPart: "", brand: "", minPrice: "", maxPrice: "", categoryPath: groups.find((g) => g.name === "category")?.anyHref })}
            >
              {t("clearFilters")}
            </Button>
            <Button type="submit" className="flex-[2]">
              {t("applyFilters")}
            </Button>
          </div>
        </form>
      </div>
    </>
  );
}

function Radio({ name, label, checked, onChange, depth = 0 }: { name: string; label: string; checked: boolean; onChange: () => void; depth?: 0 | 1 }) {
  return (
    <li>
      <label
        className={cn(
          "flex min-h-10 cursor-pointer items-center gap-3 rounded-[8px] px-2 text-[15px] transition-colors hover:bg-primary-tint/60",
          depth === 1 && "ms-5 text-[14.5px]",
          checked ? "font-semibold text-primary-deep" : "text-ink",
        )}
      >
        <input type="radio" name={name} checked={checked} onChange={onChange} className="h-[18px] w-[18px] shrink-0 accent-[var(--color-primary)]" />
        <span className="leading-snug">{label}</span>
      </label>
    </li>
  );
}

function PriceInput({ label, value, onChange, invalid }: { label: string; value: string; onChange: (v: string) => void; invalid: boolean }) {
  const id = useId();
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="text-[13px] font-medium text-muted">
        {label}
      </label>
      <input
        id={id}
        inputMode="numeric"
        dir="ltr"
        autoComplete="off"
        value={value}
        aria-invalid={invalid}
        onChange={(e) => onChange(e.target.value.replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660)).replace(/[^\d]/g, "").slice(0, 7))}
        className={cn(inputClasses, "h-11 text-start tabular-nums rtl:text-right")}
        placeholder="0"
      />
    </div>
  );
}

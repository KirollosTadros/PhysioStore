"use client";
import { useEffect, useId, useRef, useState } from "react";
import { Search } from "lucide-react";
import { useLocale } from "next-intl";
import { useTranslations } from "@/i18n/translate";
import { useRouter } from "@/i18n/navigation";
import { formatPriceRange } from "@/lib/money";
import { imageUrl } from "@/lib/images";
import type { Locale } from "@/i18n/routing";
import { cn } from "@/lib/utils";

interface Suggestion {
  slug: string;
  nameAr: string;
  nameEn: string;
  brand: string | null;
  image: string | null;
  priceMin: number;
  priceMax: number;
}

export function SearchBox({ className, defaultValue = "", id }: { className?: string; defaultValue?: string; id?: string }) {
  const t = useTranslations("common");
  const tl = useTranslations("listing");
  const locale = useLocale() as Locale;
  const router = useRouter();
  const [q, setQ] = useState(defaultValue);
  const [items, setItems] = useState<Suggestion[]>([]);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const listId = useId();
  const reqRef = useRef(0);

  useEffect(() => {
    const term = q.trim();
    // Short terms show nothing (showList checks the length), so no request and no state change.
    if (term.length < 2) return;
    const req = ++reqRef.current;
    const timer = window.setTimeout(async () => {
      try {
        const res = await fetch(`/api/v1/search/suggestions?q=${encodeURIComponent(term)}`);
        const body = await res.json();
        if (req === reqRef.current) {
          setItems(body.data ?? []);
          setActive(-1);
        }
      } catch {
        if (req === reqRef.current) setItems([]);
      }
    }, 180);
    return () => window.clearTimeout(timer);
  }, [q]);

  const submit = (term: string) => {
    setOpen(false);
    const v = term.trim();
    router.push(v ? `/search?q=${encodeURIComponent(v)}` : "/products");
  };

  const showList = open && items.length > 0 && q.trim().length >= 2;

  return (
    <form
      role="search"
      className={cn("relative", className)}
      onSubmit={(e) => {
        e.preventDefault();
        if (active >= 0 && items[active]) {
          setOpen(false);
          router.push(`/products/${items[active].slug}`);
        } else submit(q);
      }}
    >
      <label htmlFor={id ?? `${listId}-input`} className="sr-only">
        {t("searchLabel")}
      </label>
      <Search className="pointer-events-none absolute start-3.5 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-muted" aria-hidden="true" />
      <input
        id={id ?? `${listId}-input`}
        type="search"
        value={q}
        autoComplete="off"
        placeholder={t("searchPlaceholder")}
        role="combobox"
        aria-expanded={showList}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={active >= 0 ? `${listId}-${active}` : undefined}
        onChange={(e) => {
          setQ(e.target.value);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => window.setTimeout(() => setOpen(false), 150)}
        onKeyDown={(e) => {
          if (!showList) return;
          if (e.key === "ArrowDown") {
            e.preventDefault();
            setActive((a) => (a + 1) % items.length);
          } else if (e.key === "ArrowUp") {
            e.preventDefault();
            setActive((a) => (a <= 0 ? items.length - 1 : a - 1));
          } else if (e.key === "Escape") {
            setOpen(false);
          }
        }}
        className="h-11 w-full rounded-full border border-border-input bg-background ps-11 pe-4 text-[15px] text-ink placeholder:text-muted/90 transition-colors focus:border-primary focus:bg-surface focus:outline-none focus-visible:outline-2 focus-visible:outline-offset-1 [&::-webkit-search-cancel-button]:hidden"
      />
      {showList && (
        <ul
          id={listId}
          role="listbox"
          aria-label={tl("suggestions")}
          className="absolute inset-x-0 top-[calc(100%+6px)] z-50 overflow-hidden rounded-[14px] border border-border bg-surface py-1.5 shadow-menu"
        >
          {items.map((s, i) => (
            <li
              key={s.slug}
              id={`${listId}-${i}`}
              role="option"
              aria-selected={i === active}
              onMouseDown={(e) => {
                e.preventDefault();
                setOpen(false);
                router.push(`/products/${s.slug}`);
              }}
              onMouseEnter={() => setActive(i)}
              className={cn("flex cursor-pointer items-center gap-3 px-3 py-2", i === active && "bg-primary-tint")}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={imageUrl(s.image)} alt="" className="h-10 w-10 shrink-0 rounded-[8px] border border-border bg-background object-cover" />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[15px] font-medium text-ink">{locale === "ar" ? s.nameAr : s.nameEn}</span>
                <span className="block truncate text-[13px] text-muted">
                  {s.brand ? `${s.brand} · ` : ""}
                  {formatPriceRange(s.priceMin, s.priceMax, locale)}
                </span>
              </span>
            </li>
          ))}
        </ul>
      )}
    </form>
  );
}

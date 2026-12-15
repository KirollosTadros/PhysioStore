import type { ReactNode } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Link } from "@/i18n/navigation";

export interface Crumb {
  href?: string;
  label: string;
}

/** Shared page header for listing pages: breadcrumb, title, intro and an optional extra row. */
export function ListingHeader({ crumbs, title, intro, children, rtl, label }: { crumbs: Crumb[]; title: ReactNode; intro?: ReactNode; children?: ReactNode; rtl: boolean; label: string }) {
  const Sep = rtl ? ChevronLeft : ChevronRight;
  return (
    <header className="border-b border-border bg-clinical-grid">
      <div className="container-page pb-6 pt-4 md:pb-8 md:pt-6">
        <nav aria-label={label}>
          <ol className="flex flex-wrap items-center gap-1 text-[14px] text-muted">
            {crumbs.map((c, i) => (
              <li key={i} className="flex items-center gap-1">
                {i > 0 && <Sep className="h-3.5 w-3.5" aria-hidden="true" />}
                {c.href ? (
                  <Link href={c.href} className="inline-flex min-h-8 items-center hover:text-primary">
                    {c.label}
                  </Link>
                ) : (
                  <span aria-current="page" className="font-medium text-ink">
                    {c.label}
                  </span>
                )}
              </li>
            ))}
          </ol>
        </nav>
        <h1 className="text-page-heading mt-3 max-w-3xl text-ink">{title}</h1>
        {intro && <p className="mt-2 max-w-2xl text-[16px] text-muted md:text-[17px]">{intro}</p>}
        {children}
      </div>
    </header>
  );
}

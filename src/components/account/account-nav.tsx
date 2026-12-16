"use client";
import { ClipboardList, MapPin, Settings } from "lucide-react";
import { useTranslations } from "@/i18n/translate";
import { Link, usePathname } from "@/i18n/navigation";
import { cn } from "@/lib/utils";

const ITEMS = [
  { href: "/account/orders", key: "orders", Icon: ClipboardList },
  { href: "/account/addresses", key: "addresses", Icon: MapPin },
  { href: "/account/settings", key: "settings", Icon: Settings },
] as const;

export function AccountNav() {
  const t = useTranslations("account");
  const pathname = usePathname();
  if (pathname.startsWith("/account/complete-profile")) return null;
  return (
    <nav aria-label={t("title")} className="border-b border-border bg-surface">
      <ul className="container-page flex gap-1 relative overflow-x-auto">
        {ITEMS.map(({ href, key, Icon }) => {
          const active = pathname === href || pathname.startsWith(`${href}/`);
          return (
            <li key={href} className="shrink-0">
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex min-h-12 items-center gap-2 border-b-2 px-3 text-[15px] font-semibold transition-colors",
                  active ? "border-primary text-primary" : "border-transparent text-muted hover:text-ink",
                )}
              >
                <Icon className="h-4 w-4" aria-hidden="true" />
                {t(key)}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

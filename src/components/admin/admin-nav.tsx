"use client";
import { useEffect, useRef } from "react";
import { BarChart3, ClipboardList, FolderTree, Package, ScrollText, Settings, Tags, Truck, Users, Warehouse, Menu, X } from "lucide-react";
import { useTranslations } from "@/i18n/translate";
import { Link, usePathname } from "@/i18n/navigation";
import { cn } from "@/lib/utils";

export interface AdminNavItem {
  href: string;
  key: "dashboard" | "orders" | "products" | "categories" | "brands" | "providers" | "deliveryFees" | "users" | "settings" | "auditLog";
}

const ICONS = {
  dashboard: BarChart3,
  orders: ClipboardList,
  products: Package,
  categories: FolderTree,
  brands: Tags,
  providers: Warehouse,
  deliveryFees: Truck,
  users: Users,
  settings: Settings,
  auditLog: ScrollText,
};

function NavList({ items, onNavigate }: { items: AdminNavItem[]; onNavigate?: () => void }) {
  const t = useTranslations("admin.nav");
  const pathname = usePathname();
  return (
    <ul className="space-y-0.5">
      {items.map((item) => {
        const Icon = ICONS[item.key];
        const active = item.href === "/admin" ? pathname === "/admin" : pathname === item.href || pathname.startsWith(`${item.href}/`);
        return (
          <li key={item.key}>
            <Link
              href={item.href}
              onClick={onNavigate}
              aria-current={active ? "page" : undefined}
              className={cn(
                "flex min-h-11 items-center gap-3 rounded-[10px] px-3 text-[15px] font-medium transition-colors",
                active ? "bg-white/12 text-white" : "text-white/75 hover:bg-white/8 hover:text-white",
              )}
            >
              <Icon className={cn("h-[18px] w-[18px] shrink-0", active ? "text-accent" : "text-white/60")} aria-hidden="true" />
              {t(item.key)}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

export function AdminSidebarNav({ items }: { items: AdminNavItem[] }) {
  const t = useTranslations("admin");
  return (
    <nav aria-label={t("menu")}>
      <NavList items={items} />
    </nav>
  );
}

export function AdminMobileNav({ items, footer }: { items: AdminNavItem[]; footer: React.ReactNode }) {
  const t = useTranslations("admin");
  const tc = useTranslations("common");
  const ref = useRef<HTMLDialogElement>(null);
  const pathname = usePathname();
  useEffect(() => {
    ref.current?.close();
  }, [pathname]);
  return (
    <>
      <button type="button" onClick={() => ref.current?.showModal()} className="grid h-11 w-11 place-items-center rounded-full text-white hover:bg-white/10 lg:hidden" aria-label={t("menu")}>
        <Menu className="h-6 w-6" aria-hidden="true" />
      </button>
      <dialog
        ref={ref}
        aria-label={t("menu")}
        className="m-0 h-dvh max-h-none w-[min(86vw,320px)] max-w-none bg-primary-deep p-0 text-white backdrop:bg-ink/50 open:flex open:flex-col ltr:mr-auto rtl:ml-auto"
        onClick={(e) => {
          if (e.target === ref.current) ref.current?.close();
        }}
      >
        <div className="flex h-14 items-center justify-between border-b border-white/10 px-4">
          <span className="font-semibold">{t("title")}</span>
          <button type="button" onClick={() => ref.current?.close()} className="grid h-11 w-11 place-items-center rounded-full hover:bg-white/10" aria-label={tc("close")}>
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>
        <nav className="flex-1 overflow-y-auto p-3" aria-label={t("menu")}>
          <NavList items={items} onNavigate={() => ref.current?.close()} />
        </nav>
        <div className="border-t border-white/10 p-3">{footer}</div>
      </dialog>
    </>
  );
}

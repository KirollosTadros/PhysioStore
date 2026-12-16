import type { AdminNavItem } from "@/components/admin/admin-nav";

/** Admin sections in menu order. `admin: true` = hidden from staff (and refused by the database). */
export const ADMIN_SECTIONS: (AdminNavItem & { admin?: boolean })[] = [
  { key: "dashboard", href: "/admin" },
  { key: "products", href: "/admin/products", admin: true },
  { key: "categories", href: "/admin/categories", admin: true },
  { key: "brands", href: "/admin/brands", admin: true },
];

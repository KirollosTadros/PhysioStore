import type { AdminNavItem } from "@/components/admin/admin-nav";

/** Admin sections in menu order. `admin: true` = hidden from staff (and refused by the database). */
export const ADMIN_SECTIONS: (AdminNavItem & { admin?: boolean })[] = [
  { key: "dashboard", href: "/admin" },
  { key: "orders", href: "/admin/orders" },
  { key: "products", href: "/admin/products", admin: true },
  { key: "categories", href: "/admin/categories", admin: true },
  { key: "brands", href: "/admin/brands", admin: true },
  // Staff may view providers and costs (permission matrix); only admins edit.
  { key: "providers", href: "/admin/providers" },
  { key: "deliveryFees", href: "/admin/delivery-fees", admin: true },
  { key: "users", href: "/admin/users", admin: true },
  { key: "settings", href: "/admin/settings", admin: true },
  { key: "auditLog", href: "/admin/audit-log", admin: true },
];

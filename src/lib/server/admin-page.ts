import "server-only";
import { notFound, redirect } from "next/navigation";
import { getSessionContext, type AuthContext } from "./auth";

const mfaRequired = () => process.env.STAFF_MFA_REQUIRED !== "false";

/**
 * Guard for admin pages (Server Components). The database enforces the same rules;
 * this only decides what to render.
 * - signed out: sign-in page, then back here
 * - customer: 404 (the admin area is not advertised)
 * - staff/admin without two-factor: the MFA page
 */
export async function requireAdminPage(locale: string, path: string, level: "staff" | "admin" = "staff"): Promise<AuthContext & { forbidden: boolean }> {
  const ctx = await getSessionContext();
  const here = `/${locale}${path}`;
  if (!ctx) redirect(`/${locale}/sign-in?next=${encodeURIComponent(here)}`);
  if (ctx.profile.role === "customer") notFound();
  if (mfaRequired() && ctx.aal !== "aal2") redirect(`/${locale}/mfa?next=${encodeURIComponent(here)}`);
  return Object.assign(ctx, { forbidden: level === "admin" && ctx.profile.role !== "admin" });
}

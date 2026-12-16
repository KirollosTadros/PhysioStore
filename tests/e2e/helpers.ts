import type { Page } from "@playwright/test";
import { Client } from "pg";
import { DEMO_ADMIN as ADMIN, totp } from "../../scripts/demo-accounts.mjs";

// Set at load time from .demo/secrets.json (see scripts/demo-accounts.mjs).
const DEMO_ADMIN = ADMIN as typeof ADMIN & { totpSecret: string };

export const DB = "postgresql://postgres:postgres@127.0.0.1:54322/postgres";

export async function sql<T = Record<string, unknown>>(text: string, params: unknown[] = []): Promise<T[]> {
  const c = new Client({ connectionString: DB });
  await c.connect();
  try {
    return (await c.query(text, params)).rows as T[];
  } finally {
    await c.end();
  }
}

/** Email + password, then the TOTP step. */
export async function signInAdmin(page: Page, next = "/en/admin") {
  await page.goto(`/en/sign-in?next=${encodeURIComponent(next)}`);
  await page.getByLabel("Email").fill(DEMO_ADMIN.email);
  await page.getByLabel("Password").fill(DEMO_ADMIN.password);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await page.waitForURL(/\/mfa/);
  await page.getByLabel(/code/i).fill(totp(DEMO_ADMIN.totpSecret));
  await page.getByRole("button", { name: /verify/i }).click();
  await page.waitForURL((u) => !u.pathname.includes("/mfa") && !u.pathname.includes("sign-in"));
}

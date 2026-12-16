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

export const MAILPIT = process.env.MAILPIT_URL ?? "http://127.0.0.1:54324";

interface MailSummary {
  ID: string;
  Subject: string;
  To: { Address: string }[];
}

/** Waits for a message to `to` whose subject matches, and returns its text and html. */
export async function waitForMail(to: string, subject: RegExp = /./, timeoutMs = 30_000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const res = await fetch(`${MAILPIT}/api/v1/search?query=${encodeURIComponent(`to:"${to}"`)}`);
    const body = (await res.json()) as { messages: MailSummary[] };
    const hit = body.messages.find((m) => subject.test(m.Subject));
    if (hit) {
      const msg = (await (await fetch(`${MAILPIT}/api/v1/message/${hit.ID}`)).json()) as { Text: string; HTML: string; Subject: string };
      return msg;
    }
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error(`No email to ${to} matching ${subject}`);
}

export async function firstPublishedProduct(): Promise<{ id: string; slug: string; name_ar: string }> {
  const [p] = await sql<{ id: string; slug: string; name_ar: string }>(
    "select id, slug, name_ar from products where status = 'published' and availability <> 'unavailable' order by created_at limit 1",
  );
  return p;
}

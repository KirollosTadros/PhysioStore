#!/usr/bin/env node
// Runs the scheduled jobs against the local app: sends queued emails and
// expires quotes. `--watch` repeats every 30 seconds (development stand-in
// for the hosting provider's cron). Reads CRON_SECRET from .env.local.
import { readFileSync } from "node:fs";

const env = Object.fromEntries(
  readFileSync(new URL("../.env.local", import.meta.url), "utf8")
    .split("\n")
    .filter((l) => /^[A-Z_]+=/.test(l))
    .map((l) => [l.slice(0, l.indexOf("=")), l.slice(l.indexOf("=") + 1).replace(/^"|"$/g, "")]),
);
const base = process.env.BASE_URL ?? env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";
const secret = process.env.CRON_SECRET ?? env.CRON_SECRET;
if (!secret) {
  console.error("CRON_SECRET is not set in .env.local");
  process.exit(1);
}

async function call(path) {
  const res = await fetch(`${base}${path}`, { method: "POST", headers: { Authorization: `Bearer ${secret}` } });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`${path}: ${res.status} ${JSON.stringify(body)}`);
  return body.data;
}

async function once() {
  const quotes = await call("/api/v1/internal/jobs/quotes");
  const emails = await call("/api/v1/internal/jobs/emails");
  console.log(new Date().toISOString(), "quotes", JSON.stringify(quotes), "emails", JSON.stringify(emails));
}

if (process.argv.includes("--watch")) {
  for (;;) {
    await once().catch((e) => console.error(e.message));
    await new Promise((r) => setTimeout(r, 30_000));
  }
} else {
  await once();
}

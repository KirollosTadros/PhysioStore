// Section 7 outbox and acceptance test 10: if sending fails, the order is
// still saved and the email is sent on a later run.
import { beforeAll, describe, expect, it } from "vitest";
import { makeUser, placeOrder, sql, type TestUser } from "../helpers";
import { runEmailJob } from "@/lib/server/jobs";
import * as emailsRoute from "@/app/api/v1/internal/jobs/emails/route";
import * as quotesRoute from "@/app/api/v1/internal/jobs/quotes/route";

const MAILPIT = process.env.MAILPIT_URL ?? "http://127.0.0.1:54324";
const post = (path: string, auth?: string) =>
  new Request(`http://localhost:3000/api/v1/internal/jobs/${path}`, { method: "POST", headers: auth ? { authorization: auth } : {} });

const noParams = { params: Promise.resolve({}) };

let customer: TestUser & { addressId?: string };

beforeAll(async () => {
  customer = await makeUser();
  // Start from an empty queue so the failing run below touches only this test's rows.
  for (let i = 0; i < 20 && (await runEmailJob(50)).claimed > 0; i++);
});

async function outboxFor(orderId: string) {
  return sql<{ type: string; status: string; attempts: number; last_error: string | null; retry_later: boolean; language: string; recipient: string }>(
    "select type, status, attempts, last_error, send_after > now() as retry_later, language::text, recipient from email_outbox where data->>'orderId' = $1 order by type",
    [orderId],
  );
}

describe("email job", () => {
  it("rejects calls without the cron secret", async () => {
    expect((await emailsRoute.POST(post("emails"), noParams)).status).toBe(401);
    expect((await emailsRoute.POST(post("emails", "Bearer wrong-secret"), noParams)).status).toBe(401);
    expect((await quotesRoute.POST(post("quotes", `Bearer ${process.env.CRON_SECRET}x`), noParams)).status).toBe(401);
    const ok = await quotesRoute.POST(post("quotes", `Bearer ${process.env.CRON_SECRET}`), noParams);
    expect(ok.status).toBe(200);
  });

  it("keeps the order when email fails, then retries and sends (acceptance 10)", async () => {
    const placed = await placeOrder(customer, [["ortholine-wrist-splint", 1]]);
    expect(placed.error).toBeNull();
    const orderId = placed.data.id as string;

    // Run 1: the email service is down.
    const down = await runEmailJob(50, async () => {
      throw new Error("smtp timeout");
    });
    expect(down.failed).toBeGreaterThanOrEqual(2);
    expect((await sql("select id from orders where id = $1", [orderId])).length).toBe(1);
    const failed = await outboxFor(orderId);
    expect(failed.map((r) => r.type)).toEqual(["order_requested_customer", "order_requested_staff"]);
    for (const r of failed) {
      expect(r).toMatchObject({ status: "failed", attempts: 1, last_error: "smtp timeout", retry_later: true });
    }
    expect(failed[0]).toMatchObject({ recipient: customer.email, language: "en" });

    // Not due yet: a run straight away does not resend.
    const early = await runEmailJob(50, async () => undefined);
    expect(early.claimed).toBe(0);

    // The back-off has passed: the next run sends through the real transport (Mailpit).
    await sql("update email_outbox set send_after = now() where data->>'orderId' = $1", [orderId]);
    const up = await runEmailJob(50);
    expect(up).toMatchObject({ claimed: 2, sent: 2, failed: 0 });
    const sent = await outboxFor(orderId);
    for (const r of sent) expect(r).toMatchObject({ status: "sent", attempts: 2, last_error: null });

    const res = await fetch(`${MAILPIT}/api/v1/search?query=${encodeURIComponent(`to:"${customer.email}"`)}`);
    const body = (await res.json()) as { messages: { Subject: string }[] };
    expect(body.messages.map((m) => m.Subject)).toContain(`We received your request ${(placed.data as { number: string }).number}`);
  });
});

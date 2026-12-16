import "server-only";
import { timingSafeEqual } from "node:crypto";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { publicEnv } from "@/lib/env";
import { EMAIL_TYPES, renderEmail, type EmailData, type EmailType } from "@/lib/email/templates";
import { sendEmail, type OutgoingEmail } from "@/lib/email/transport";
import { ApiError } from "./errors";

/** Scheduled jobs are called with `Authorization: Bearer $CRON_SECRET`. */
export function assertCron(request: Request) {
  const secret = process.env.CRON_SECRET;
  const got = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "") ?? "";
  const ok = !!secret && got.length === secret.length && timingSafeEqual(Buffer.from(got), Buffer.from(secret));
  if (!ok) throw new ApiError("UNAUTHENTICATED");
}

interface OutboxRow {
  id: string;
  type: string;
  recipient: string;
  language: "ar" | "en";
  data: EmailData;
  attempts: number;
}

export interface EmailJobResult {
  claimed: number;
  sent: number;
  failed: number;
}

/**
 * Sends queued emails (section 7). A failure leaves the row for a later run,
 * with back-off, so an order request is never lost because email was down
 * (acceptance test 10).
 */
export async function runEmailJob(limit = 20, send: (m: OutgoingEmail) => Promise<void> = sendEmail): Promise<EmailJobResult> {
  const admin = createSupabaseAdminClient();
  const { data, error } = await admin.rpc("claim_emails", { p_limit: limit });
  if (error) throw new Error(`claim_emails: ${error.message}`);
  const rows = (data ?? []) as OutboxRow[];
  let sent = 0;
  let failed = 0;
  for (const row of rows) {
    let ok = false;
    let message: string | null = null;
    try {
      if (!EMAIL_TYPES.includes(row.type as EmailType)) throw new Error(`unknown email type ${row.type}`);
      const rendered = renderEmail(row.type as EmailType, row.language, row.data ?? {}, publicEnv.siteUrl);
      await send({ to: row.recipient, ...rendered });
      ok = true;
    } catch (e) {
      message = e instanceof Error ? e.message : String(e);
    }
    const fin = await admin.rpc("finish_email", { p_id: row.id, p_ok: ok, p_error: message });
    if (fin.error) console.error("finish_email failed", row.id, fin.error.message);
    if (ok) sent++;
    else failed++;
  }
  return { claimed: rows.length, sent, failed };
}

export async function runQuoteExpiryJob(): Promise<{ expired: number; reminded: number }> {
  const admin = createSupabaseAdminClient();
  const { data, error } = await admin.rpc("expire_quotes");
  if (error) throw new Error(`expire_quotes: ${error.message}`);
  return data as { expired: number; reminded: number };
}

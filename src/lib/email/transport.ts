import "server-only";

export interface OutgoingEmail {
  to: string;
  subject: string;
  html: string;
  text: string;
}

const TEST_RECIPIENT = /@(?:[a-z0-9-]+\.)*(?:test|example\.(?:com|org|net)|resend\.dev)$/i;

/**
 * Sends one email. With EMAIL_API_KEY set it uses Resend; otherwise it hands
 * the message to the local Mailpit server, so nothing leaves the machine.
 *
 * Until the store goes live (EMAIL_TEST_ONLY !== "false"), real delivery is
 * limited to test addresses, so a development database can never email a
 * real customer.
 */
export async function sendEmail(msg: OutgoingEmail): Promise<void> {
  const from = process.env.EMAIL_FROM || "PhysioStore <orders@physio-store.test>";
  const apiKey = process.env.EMAIL_API_KEY;
  if (apiKey) {
    if (process.env.EMAIL_TEST_ONLY !== "false" && !TEST_RECIPIENT.test(msg.to)) {
      throw new Error("blocked: not a test recipient (EMAIL_TEST_ONLY)");
    }
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from, to: [msg.to], subject: msg.subject, html: msg.html, text: msg.text }),
    });
    if (!res.ok) throw new Error(`resend ${res.status}: ${(await res.text()).slice(0, 300)}`);
    return;
  }
  const mailpit = process.env.MAILPIT_URL;
  if (!mailpit) throw new Error("no email transport configured (EMAIL_API_KEY or MAILPIT_URL)");
  const m = from.match(/^\s*(.*?)\s*<([^>]+)>\s*$/);
  const res = await fetch(`${mailpit.replace(/\/$/, "")}/api/v1/send`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      From: m ? { Name: m[1].replace(/^"|"$/g, ""), Email: m[2] } : { Email: from },
      To: [{ Email: msg.to }],
      Subject: msg.subject,
      HTML: msg.html,
      Text: msg.text,
    }),
  });
  if (!res.ok) throw new Error(`mailpit ${res.status}: ${(await res.text()).slice(0, 300)}`);
}

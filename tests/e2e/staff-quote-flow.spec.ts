import { expect, test } from "@playwright/test";
import { config } from "dotenv";
import { signInAdmin, sql } from "./helpers";

config({ path: ".env.local", quiet: true });

// M5 done-when, through the real screens: an admin prices a request in the
// quote editor, the customer accepts on their order page, and the admin moves
// the order to delivered and records the cash. Arabic customer, English admin.
// Filled in by the test so cleanup runs even when an assertion fails.
const created: { orderId?: string; userId?: string } = {};
test.afterAll(async () => {
  if (created.orderId) {
    await sql("delete from email_outbox where data->>'orderId' = $1", [created.orderId]);
    await sql("delete from orders where id = $1", [created.orderId]);
  }
  if (created.userId) await sql("delete from auth.users where id = $1", [created.userId]);
});

test("staff quote → customer accepts → preparing → shipped → delivered → cash", async ({ browser }) => {
  const { makeUser, placeOrder } = await import("../helpers");
  const customer = await makeUser();
  created.userId = customer.id;
  const placed = await placeOrder(customer, [["ortholine-wrist-splint", 1], ["vitalis-balance-board", 1]]);
  expect(placed.error).toBeNull();
  const orderId = placed.data.id as string;
  created.orderId = orderId;

  // Admin side.
  const adminCtx = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
  const admin = await adminCtx.newPage();
  await signInAdmin(admin, `/en/admin/orders/${orderId}`);
  await admin.goto(`/en/admin/orders/${orderId}`);
  await expect(admin.getByRole("heading", { name: "Send a quote" })).toBeVisible();
  await expect(admin.getByLabel(/^Unit price \(EGP\) — /)).toHaveCount(2);
  await admin.getByLabel("Unit price (EGP) — Ortholine Wrist Splint").fill("420");
  // QUO-3: the balance board is out; offer a knee brace instead.
  const board = admin.locator("ol > li", { hasText: "Balance Board" });
  await board.getByLabel("Available", { exact: true }).uncheck();
  await board.getByRole("button", { name: "Offer an alternative" }).click();
  await board.getByLabel(/^Search products — /).fill("knee");
  await board.getByRole("button", { name: /Hinged Knee Brace/ }).click();
  await admin.getByLabel(/^Unit price \(EGP\) — Alternative — /).fill("1150");
  await admin.getByRole("button", { name: "Send quote" }).click();
  const dialog = admin.getByRole("dialog");
  await expect(dialog).toContainText("EGP 1,");
  await dialog.getByRole("button", { name: "Send quote" }).click();
  await expect(admin.getByRole("heading", { name: "Quote versions" })).toBeVisible();
  await expect(admin.getByText("Quote sent").first()).toBeVisible();

  // Customer side, in Arabic on a phone.
  const custCtx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  const cust = await custCtx.newPage();
  await cust.goto(`/ar/sign-in?next=${encodeURIComponent(`/ar/account/orders/${orderId}`)}`);
  await cust.getByLabel("البريد الإلكتروني").fill(customer.email);
  await cust.getByLabel("كلمة المرور").fill(customer.password);
  await cust.getByRole("button", { name: "تسجيل الدخول", exact: true }).click();
  await cust.waitForURL(new RegExp(`/ar/account/orders/${orderId}`));
  await expect(cust.getByText("السعر جاهز").first()).toBeVisible();
  await expect(cust.getByText("بديل مقترح").first()).toBeVisible();
  // No provider or cost anywhere on the customer's page.
  // The page ships every translation label (including admin ones like "provider"),
  // so check for private values, not for words.
  const html = await cust.content();
  expect(html).not.toMatch(/Ortho Trading|Nile Medical|Alex Rehab|unit_cost|provider_id/);
  const text = await cust.locator("body").innerText();
  expect(text).not.toMatch(/تكلفة|Provider|Unit cost|411\.11/i);
  await cust.getByRole("button", { name: "الموافقة على السعر" }).first().click();
  await expect(cust.getByText("تم التأكيد").first()).toBeVisible();

  // Admin moves it along.
  await admin.reload();
  for (const step of ["Start preparing", "Mark shipped", "Mark delivered"]) {
    await admin.getByRole("button", { name: step }).click();
    await admin.getByRole("dialog").getByRole("button", { name: step }).click();
    await expect(admin.getByRole("button", { name: step })).toHaveCount(0);
  }
  await admin.getByRole("button", { name: "Record cash received" }).click();
  await admin.getByRole("dialog").getByRole("button", { name: "Record cash received" }).click();
  await expect(admin.getByText("No payment recorded.")).toHaveCount(0, { timeout: 15_000 });

  const [row] = await sql<{ status: string; payment_status: string }>("select status, payment_status from orders where id = $1", [orderId]);
  expect(row).toEqual({ status: "delivered", payment_status: "paid" });

  await adminCtx.close();
  await custCtx.close();
});

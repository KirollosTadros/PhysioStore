import { expect, test } from "@playwright/test";
import { firstPublishedProduct, sql, waitForMail } from "./helpers";

// Acceptance test 13: a new customer goes from registration to an order
// request, in Arabic, on a 360 px phone. It also covers acceptance test 1
// (the guest's request list survives sign-up and sign-in).
// Remove the accounts this test creates (orders first; they keep a user reference).
test.afterAll(async () => {
  const users = "select id from auth.users where email like 'e2e-%@example.test'";
  await sql("delete from email_outbox where recipient like 'e2e-%@example.test'");
  await sql(`delete from orders where user_id in (${users})`);
  await sql(`delete from auth.users where email like 'e2e-%@example.test'`);
});

test.use({ viewport: { width: 360, height: 780 }, locale: "ar-EG", hasTouch: true, isMobile: true });

test("new customer: guest cart → register → verify → complete profile → request order (ar, 360px)", async ({ page }) => {
  const email = `e2e-${Date.now()}@example.test`;
  const product = await firstPublishedProduct();

  // 1. Guest adds a product to the request list.
  await page.goto(`/ar/products/${product.slug}`);
  await page.getByRole("button", { name: "أضف إلى الطلب" }).first().click();
  await page.goto("/ar/cart");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(page.getByText(product.name_ar).first()).toBeVisible();

  // 2. Continue: signed-out visitors are sent to sign in, then to register.
  await page.getByRole("link", { name: /سجّل الدخول|اطلب الآن/ }).last().click();
  await page.waitForURL(/\/ar\/sign-in\?next=/);
  await page.getByRole("link", { name: "أنشئ حسابًا" }).click();
  await page.waitForURL(/\/ar\/register/);
  await page.getByLabel("الاسم بالكامل").fill("منى أحمد");
  await page.getByLabel("البريد الإلكتروني").fill(email);
  await page.getByLabel("كلمة المرور").fill("Physio-e2e-2026");
  await page.getByRole("button", { name: "إنشاء الحساب" }).click();
  await expect(page.getByText("تحقق من بريدك الإلكتروني")).toBeVisible();

  // 3. Open the verification link from the email (same browser).
  const mail = await waitForMail(email);
  // The sign-up email is in the language the customer used (Arabic here).
  expect(mail.HTML).toContain("أكّد بريدك الإلكتروني");
  expect(mail.HTML).toContain('dir="rtl"');
  const link = mail.Text.match(/https?:\/\/\S+verify\S+/)?.[0] ?? mail.HTML.match(/href="([^"]+verify[^"]+)"/)?.[1];
  expect(link, "verification link").toBeTruthy();
  await page.goto(link!.replace(/&amp;/g, "&"));
  await page.waitForURL(/\/ar\/account\/complete-profile/);

  // 4. Complete the profile: the name from sign-up is kept; add phone and address.
  await expect(page.getByLabel("الاسم الكامل")).toHaveValue("منى أحمد");
  await page.getByLabel("رقم الموبايل").fill("01012345678");
  await page.getByLabel("المحافظة").selectOption({ label: "القاهرة" });
  await page.getByLabel(/المدينة/).fill("مدينة نصر");
  await page.getByLabel("الشارع").fill("شارع عباس العقاد");
  await page.getByLabel("العقار").fill("12");
  await page.getByRole("button", { name: /حفظ/ }).click();
  await page.waitForURL(/\/ar\/checkout/);

  // 5. Acceptance 1: the guest's item is still there after signing up.
  await expect(page.getByText(product.name_ar).first()).toBeVisible();
  await expect(page.getByText("مدينة نصر")).toBeVisible();
  const submit = page.getByRole("button", { name: "اطلب الآن" }).last();
  await expect(submit).toBeEnabled();
  // Nothing on the page overflows the phone width.
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow).toBeLessThanOrEqual(0);
  await submit.click();

  // 6. The order page confirms the request; the request list is now empty.
  await page.waitForURL(/\/ar\/account\/orders\/[0-9a-f-]+\?sent=1/);
  await expect(page.getByText("تم إرسال الطلب").first()).toBeVisible();
  const orders = await sql<{ status: string; n: number }>(
    "select o.status, (select count(*)::int from order_items i where i.order_id = o.id) n from orders o join auth.users u on u.id = o.user_id where u.email = $1",
    [email],
  );
  expect(orders).toEqual([{ status: "requested", n: 1 }]);
  expect(await page.evaluate(() => localStorage.getItem("physio.cart.v1"))).toMatch(/^\[\]$|^null$/);

  // ORD: the request emails go to the customer (in Arabic) and to staff.
  const orderNumber = (await sql<{ number: string }>("select o.number from orders o join auth.users u on u.id = o.user_id where u.email = $1", [email]))[0].number;
  const outbox = await sql<{ type: string; language: string }>(
    "select type, language::text from email_outbox where data->>'number' = $1 order by type",
    [orderNumber],
  );
  expect(outbox).toEqual([
    { type: "order_requested_customer", language: "ar" },
    { type: "order_requested_staff", language: "en" },
  ]);
});

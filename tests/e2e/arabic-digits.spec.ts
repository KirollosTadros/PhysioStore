import { expect, test, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import { signInAdmin, sql } from "./helpers";

// D9: Arabic pages show Arabic-Indic digits. Western digits are allowed only
// inside identifiers people copy or type elsewhere: words with Latin letters,
// "@" or "+" (order numbers like PS-1001, emails, model numbers), Egyptian
// mobile numbers (01x xxxx xxxx), form field values, and elements marked
// data-raw (audit log ids and stored values).

const ids = JSON.parse(readFileSync(".demo/ids.json", "utf8")) as Record<string, string>;
const phone = /^0?1[0125][\d ]{8,11}$/;

// Text people typed (product names with model numbers, notes, names) is shown
// exactly as typed, so text taken from it is allowed. A bare number is never
// treated as typed text.
let content: string[] = [];
test.beforeAll(async () => {
  const rows = await sql<{ t: string }>(
    `select unnest(array[name_ar, name_en, short_ar, description_ar, specs::text]) as t from products
     union all select name_ar from categories union all select name from brands union all select name from providers
     union all select notes from providers union all select note from order_notes union all select customer_note from orders union all select customer_note from quotes
     union all select cancel_reason from orders union all select full_name from profiles`,
  );
  content = rows.map((r) => r.t).filter(Boolean);
});

async function westernDigits(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const found: string[] = [];
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      const el = n.parentElement;
      if (!el || el.closest("script, style, noscript, textarea, [hidden], .sr-only, [data-raw]")) continue;
      const text = n.textContent ?? "";
      if (!/[0-9]/.test(text)) continue;
      const style = getComputedStyle(el);
      if (style.display === "none" || style.visibility === "hidden") continue;
      found.push(`${text.trim()}  <${el.tagName.toLowerCase()} class="${(el.getAttribute("class") ?? "").slice(0, 50)}"> in ${el.parentElement?.tagName.toLowerCase()}.${(el.parentElement?.getAttribute("class") ?? "").slice(0, 40)}`);
    }
    return found;
  }).then((texts) =>
    texts.filter((entry) => {
      const t = entry.split("  <")[0];
      if (/[^\d\s.,:٬٫-]/.test(t) && content.some((c) => c.includes(t))) return false;
      const rest = t.replace(/(\+?20|0)1[0125][\d ]{7,10}\d/g, "");
      return rest.split(/\s+/).some((w) => /[0-9]/.test(w) && !/[A-Za-z@+_]/.test(w) && !phone.test(w));
    }),
  );
}

const shop = [
  "/ar",
  "/ar/products",
  "/ar/products?category=supports&minPrice=500",
  "/ar/products/medora-sonic-3-ultrasound",
  "/ar/categories/supports",
  "/ar/search?q=%D8%A7%D8%AC%D9%87%D8%B2%D9%87",
  "/ar/cart",
  "/ar/sign-in",
  "/ar/register",
];

test("public Arabic pages use Arabic digits", async ({ page }) => {
  for (const path of shop) {
    await page.goto(path);
    expect.soft(await westernDigits(page), path).toEqual([]);
  }
});

test("customer Arabic pages use Arabic digits", async ({ page }) => {
  await page.goto(`/ar/sign-in?next=${encodeURIComponent("/ar/account/orders")}`);
  await page.getByLabel("البريد الإلكتروني").fill("customer@physio-store.test");
  await page.getByLabel("كلمة المرور").fill("Demo-customer-2026!");
  await page.getByRole("button", { name: "تسجيل الدخول", exact: true }).click();
  await page.waitForURL(/\/ar\/account\/orders/);
  for (const path of ["/ar/account/orders", `/ar/account/orders/${ids.quotedOrder}`, `/ar/account/orders/${ids.aboveOrder}`, `/ar/account/orders/${ids.acceptedOrder}`, "/ar/account/addresses", "/ar/account/settings", "/ar/checkout"]) {
    await page.goto(path);
    expect.soft(await westernDigits(page), path).toEqual([]);
  }
});

test("admin Arabic pages use Arabic digits", async ({ page }) => {
  await signInAdmin(page, "/en/admin");
  for (const path of ["/ar/admin", "/ar/admin/orders", `/ar/admin/orders/${ids.checkingOrder}`, `/ar/admin/orders/${ids.acceptedOrder}`, "/ar/admin/providers", "/ar/admin/delivery-fees", "/ar/admin/users", "/ar/admin/settings", "/ar/admin/audit-log", "/ar/admin/products", `/ar/admin/products/${ids.editProduct}`, "/ar/admin/categories", "/ar/admin/brands"]) {
    await page.goto(path);
    expect.soft(await westernDigits(page), path).toEqual([]);
  }
});

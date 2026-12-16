// M3 "done when": the admin adds and publishes a product without help (with a photo upload),
// and it can be found in both languages. Also PRD-2 (preview), PRD-3 (errors beside fields)
// and acceptance test 14 (drafts hidden).
import path from "node:path";
import { expect, test } from "@playwright/test";
import { signInAdmin, sql } from "./helpers";

const stamp = Date.now().toString(36);
const nameEn = `Orbis Pulse ${stamp}`;
const nameAr = `جهاز أوربيس ${stamp}`;

test.afterAll(async () => {
  await sql("delete from public.products where name_en = $1", [nameEn]);
});

test("admin creates, previews and publishes a product; customers find it in Arabic and English", async ({ page, browser }) => {
  await signInAdmin(page, "/en/admin/products/new");
  await page.goto("/en/admin/products/new");
  await expect(page.getByRole("heading", { level: 1, name: "Add product" })).toBeVisible();

  // Publishing an empty product shows the problems beside the fields.
  await page.getByRole("button", { name: "Publish" }).first().click();
  await expect(page.getByText("Some fields need attention")).toBeVisible();
  await expect(page.locator("#f-nameAr")).toHaveAttribute("aria-invalid", "true");
  await expect(page.locator("#f-priceMin-err, #f-priceMin ~ p").first()).toBeVisible();
  await expect(page.locator("#f-categoryIds")).toContainText("Required to publish");

  // Photo upload through the signed upload URL.
  await page.locator('input[type=file][multiple]').setInputFiles(path.join(__dirname, "fixtures/device.png"));
  await expect(page.getByText("Uploading…")).toBeHidden({ timeout: 20_000 });
  await expect(page.locator("#f-images img")).toHaveCount(1);

  await page.locator("#f-nameAr").fill(nameAr);
  await page.locator("#f-nameEn").fill(nameEn);
  await page.locator("#f-shortAr").fill("جهاز تحفيز للعيادات");
  await page.locator("#f-shortEn").fill("Clinic stimulation unit");
  await page.locator("#f-descriptionAr").fill("وصف كامل للجهاز.\n\n- برامج متعددة\n- بطارية قابلة للشحن");
  await page.locator("#f-descriptionEn").fill("Full description.\n\n- Many programs\n- Rechargeable battery");
  await page.locator("#f-priceMin").fill("4,000");
  await page.locator("#f-priceMax").fill("3000");
  await page.getByLabel("TENS and EMS units").check();

  // Max below min is caught before sending.
  await page.getByRole("button", { name: "Publish" }).first().click();
  await expect(page.getByText("Must be equal to or higher than “Price from”.")).toBeVisible();
  await page.locator("#f-priceMax").fill("5500");

  // Preview in both languages (PRD-2).
  await page.getByRole("button", { name: "Preview" }).first().click();
  const dialog = page.getByRole("dialog", { name: "Preview" });
  await expect(dialog.getByRole("heading", { name: nameAr })).toBeVisible();
  await dialog.getByRole("button", { name: "English" }).click();
  await expect(dialog.getByRole("heading", { name: nameEn })).toBeVisible();
  await expect(dialog.getByText("EGP 4,000 – 5,500")).toBeVisible();
  await expect(dialog.getByRole("listitem").filter({ hasText: "Rechargeable battery" })).toBeVisible();
  await dialog.getByRole("button", { name: "Close preview" }).click();

  // Save as draft first: hidden from customers.
  await page.getByRole("button", { name: "Save draft" }).first().click();
  await page.waitForURL(/\/admin\/products\/[0-9a-f-]{36}\?notice=created/);
  await expect(page.getByText("Draft saved.")).toBeVisible();
  const [{ slug }] = await sql<{ slug: string }>("select slug from public.products where name_en = $1", [nameEn]);
  const guest = await browser.newPage();
  expect((await guest.goto(`/en/products/${slug}`))?.status()).toBe(404);

  // Publish.
  await page.getByRole("button", { name: "Publish" }).first().click();
  await expect(page.getByText("Published. Customers can see it now.")).toBeVisible();
  await expect(page.getByText("Published", { exact: true }).first()).toBeVisible();

  // Customers find it in both languages (search normalises Arabic variants).
  await guest.goto(`/ar/search?q=${encodeURIComponent(`اوربيس ${stamp}`)}`);
  await expect(guest.getByRole("link", { name: nameAr }).first()).toBeVisible();
  await guest.goto(`/en/search?q=${encodeURIComponent(nameEn)}`);
  await expect(guest.getByRole("link", { name: nameEn }).first()).toBeVisible();
  await guest.goto(`/en/products/${slug}`);
  await expect(guest.getByRole("heading", { level: 1, name: nameEn })).toBeVisible();
  // The uploaded photo really loads (through the image optimizer), not just an <img> tag.
  const photo = guest.locator("main img[src*='product-images']").first();
  await expect(photo).toBeVisible();
  await expect.poll(() => photo.evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth > 0)).toBe(true);
  await guest.close();
});

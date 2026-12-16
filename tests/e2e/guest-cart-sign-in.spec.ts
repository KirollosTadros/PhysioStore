import { expect, test } from "@playwright/test";
import { DEMO_CUSTOMER } from "../../scripts/demo-accounts.mjs";
import { firstPublishedProduct, sql } from "./helpers";

// Acceptance test 1: a guest's request list is kept after signing in.
test.use({ viewport: { width: 768, height: 1000 } });

test("guest request list survives sign-in and reaches checkout (en, 768px)", async ({ page }) => {
  const product = await firstPublishedProduct();
  const [{ name_en }] = await sql<{ name_en: string }>("select name_en from products where id = $1", [product.id]);

  await page.goto(`/en/products/${product.slug}`);
  await page.getByRole("button", { name: "Add to request" }).first().click();
  await page.goto("/en/cart");
  await expect(page.getByText(name_en).first()).toBeVisible();
  await page.getByRole("link", { name: /Sign in to request/ }).last().click();

  await page.waitForURL(/\/en\/sign-in\?next=/);
  await page.getByLabel("Email").fill(DEMO_CUSTOMER.email);
  await page.getByLabel("Password").fill(DEMO_CUSTOMER.password);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await page.waitForURL(/\/en\/checkout/);

  // The item is still there, with a delivery address and fee ready.
  await expect(page.getByRole("heading", { level: 1, name: "Send your request" })).toBeVisible();
  await expect(page.getByText(name_en).first()).toBeVisible();
  await expect(page.getByRole("radio").first()).toBeChecked();
  await expect(page.getByText(/^Delivery to /)).toBeVisible();
  await expect(page.getByRole("button", { name: "Request order" }).first()).toBeEnabled();
  // Not submitted: the demo customer's orders stay as seeded.
  await page.evaluate(() => localStorage.removeItem("physio.cart.v1"));
});

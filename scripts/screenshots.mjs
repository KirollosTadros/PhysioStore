// Screenshot review loop: every page in Arabic and English at 360, 768 and 1440 px.
// Usage: node scripts/screenshots.mjs <round-name> [pageFilter] [--scale=2]
// Pages that need a signed-in customer use the demo account created by
// `npm run demo:seed` (credentials in scripts/demo-accounts.mjs).
import { chromium } from "playwright";
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { DEMO_CUSTOMER, DEMO_ADMIN, totp, readDemoFile } from "./demo-accounts.mjs";

const BASE = process.env.BASE_URL ?? "http://localhost:3000";
const round = process.argv[2] ?? "round-1";
const filter = process.argv[3] && !process.argv[3].startsWith("--") ? process.argv[3] : null;
const scale = Number((process.argv.find((a) => a.startsWith("--scale=")) ?? "--scale=1").split("=")[1]);
const widthArg = process.argv.find((a) => a.startsWith("--widths="));
const widths = widthArg ? widthArg.split("=")[1].split(",").map(Number) : [360, 768, 1440];
const locales = ["ar", "en"];

const pages = [
  { name: "home", path: "" },
  { name: "product", path: "/products/medora-sonic-3-ultrasound" },
  { name: "listing", path: "/products" },
  { name: "listing-filtered", path: "/products?category=supports&bodyPart=knee&minPrice=500&sort=price_asc" },
  {
    name: "filters-open",
    path: "/products?bodyPart=knee",
    widths: [360, 768],
    action: async (page) => {
      await page.locator("button[aria-haspopup=dialog]:visible").first().click();
      await page.waitForTimeout(200);
    },
    viewportOnly: true,
  },
  { name: "category", path: "/categories/supports" },
  { name: "subcategory", path: "/categories/knee-supports" },
  { name: "search", path: "/search?q=%D8%A7%D8%AC%D9%87%D8%B2%D9%87" },
  { name: "search-empty", path: "/search?q=zzzzqqq" },
  { name: "cart", path: "/cart", cart: true },
  { name: "cart-empty", path: "/cart" },
  { name: "sign-in", path: "/sign-in" },
  { name: "register", path: "/register" },
  { name: "checkout", path: "/checkout", cart: true, auth: "customer" },
  { name: "quote", path: "/account/orders/{quotedOrder}", auth: "customer" },
  { name: "quote-above", path: "/account/orders/{aboveOrder}", auth: "customer" },
  { name: "orders", path: "/account/orders", auth: "customer" },
  { name: "addresses", path: "/account/addresses", auth: "customer" },
  { name: "settings", path: "/account/settings", auth: "customer" },
  { name: "complete-profile", path: "/account/complete-profile?next=%2Fcheckout", auth: "incomplete" },
  { name: "checkout-new-address", path: "/checkout", cart: true, auth: "noaddress" },
  { name: "admin-dashboard", path: "/admin", auth: "admin" },
  { name: "admin-orders", path: "/admin/orders", auth: "admin" },
  { name: "admin-order", path: "/admin/orders/{checkingOrder}", auth: "admin" },
  { name: "admin-order-accepted", path: "/admin/orders/{acceptedOrder}", auth: "admin" },
  { name: "admin-orders-waiting", path: "/admin/orders?tab=waiting", auth: "admin" },
  { name: "admin-providers", path: "/admin/providers", auth: "admin" },
  { name: "admin-delivery-fees", path: "/admin/delivery-fees", auth: "admin" },
  { name: "admin-users", path: "/admin/users", auth: "admin" },
  { name: "admin-settings", path: "/admin/settings", auth: "admin" },
  { name: "admin-audit-log", path: "/admin/audit-log", auth: "admin" },
  { name: "admin-products", path: "/admin/products", auth: "admin" },
  { name: "admin-product-new", path: "/admin/products/new", auth: "admin" },
  { name: "admin-product-edit", path: "/admin/products/{editProduct}", auth: "admin" },
  { name: "admin-categories", path: "/admin/categories", auth: "admin" },
  { name: "admin-brands", path: "/admin/brands", auth: "admin" },
  {
    // Quote editor with the first item marked unavailable and an alternative picked.
    name: "admin-order-substitute",
    path: "/admin/orders/{requestedOrder}",
    auth: "admin",
    widths: [360, 1440],
    action: async (page) => {
      const item = page.locator("ol > li").first();
      await item.locator('input[type="checkbox"]').first().uncheck();
      await item.getByRole("button", { name: /Offer an alternative|اقترح بديلًا/ }).click();
      await item.locator('input[type="search"]').fill("knee");
      await item.getByRole("button", { name: /Knee|ركب/ }).first().click();
      await page.waitForTimeout(200);
    },
  },
  {
    name: "admin-category-dialog",
    path: "/admin/categories",
    auth: "admin",
    widths: [360, 1440],
    viewportOnly: true,
    action: async (page) => {
      await page.getByRole("button", { name: /Edit|تعديل/ }).first().click();
      await page.waitForTimeout(200);
    },
  },
];

const outDir = join(process.cwd(), "screenshots", round);
mkdirSync(outDir, { recursive: true });

const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH ?? "/usr/bin/google-chrome", args: ["--no-sandbox"] });

// Fresh customers for the first-order pages: "incomplete" has only an email and
// name; "noaddress" has name and phone but no saved address yet.
async function freshCustomer(who) {
  const { createClient } = await import("@supabase/supabase-js");
  const { config } = await import("dotenv");
  config({ path: ".env.local", quiet: true });
  const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SECRET_KEY, { auth: { persistSession: false } });
  const email = `shots.${who}@physio-store.test`;
  const password = "Demo-shots-2026!";
  const { data: list } = await admin.auth.admin.listUsers({ perPage: 1000 });
  let user = list.users.find((u) => u.email === email);
  if (!user) {
    const { data, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { full_name: "Nour Samir", language: "ar" } });
    if (error) throw error;
    user = data.user;
  }
  await admin.from("addresses").delete().eq("user_id", user.id);
  await admin.from("profiles").update({ full_name: "Nour Samir", phone: who === "incomplete" ? null : "+201005556677" }).eq("id", user.id);
  return { email, password };
}

async function signIn(context, who) {
  const page = await context.newPage();
  const account = who === "admin" ? DEMO_ADMIN : who === "incomplete" || who === "noaddress" ? await freshCustomer(who) : DEMO_CUSTOMER;
  await page.goto(`${BASE}/en/sign-in`);
  await page.getByLabel("Email").fill(account.email);
  await page.getByLabel("Password").fill(account.password);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  if (who === "admin") {
    await page.waitForURL(/mfa/, { timeout: 15000 });
    await page.getByLabel(/code/i).fill(totp(account.totpSecret));
    await page.getByRole("button", { name: /verify/i }).click();
  }
  await page.waitForURL((u) => !u.pathname.includes("sign-in") && !u.pathname.includes("mfa"), { timeout: 15000 });
  await page.close();
}

const ids = readDemoFile("ids.json");

const contexts = {};
async function contextFor(auth) {
  const key = auth ?? "anon";
  if (contexts[key]) return contexts[key];
  const ctx = await browser.newContext({ deviceScaleFactor: scale, reducedMotion: "reduce" });
  if (auth) await signIn(ctx, auth);
  contexts[key] = ctx;
  return ctx;
}

let count = 0;
for (const p of pages) {
  if (filter && !p.name.match(new RegExp(filter))) continue;
  let path = p.path;
  let missing = false;
  path = path.replace(/\{(\w+)\}/g, (_, k) => {
    if (!ids[k]) missing = true;
    return ids[k] ?? "";
  });
  if (missing) {
    console.log(`skip ${p.name}: demo id missing`);
    continue;
  }
  let ctx;
  try {
    ctx = await contextFor(p.auth);
  } catch (e) {
    console.log(`skip ${p.name}: sign-in failed (${e.message.split("\n")[0]})`);
    continue;
  }
  for (const locale of locales) {
    for (const width of widthArg ? widths : p.widths ?? widths) {
      const page = await ctx.newPage();
      await page.setViewportSize({ width, height: width < 500 ? 780 : 900 });
      await page.goto(`${BASE}/${locale}`, { waitUntil: "domcontentloaded" });
      await page.evaluate((withCart) => {
        if (withCart) {
          localStorage.setItem("physio.cart.v1", JSON.stringify(window.__demoCart ?? []));
        } else localStorage.removeItem("physio.cart.v1");
      }, false);
      if (p.cart && ids.cart) {
        await page.evaluate((cart) => localStorage.setItem("physio.cart.v1", JSON.stringify(cart)), ids.cart);
      }
      const res = await page.goto(`${BASE}/${locale}${path}`, { waitUntil: "networkidle" });
      await page.evaluate(() => document.fonts.ready);
      // Scroll through the page so lazy images load, then return to the top.
      await page.evaluate(async () => {
        for (let y = 0; y < document.body.scrollHeight; y += 600) {
          window.scrollTo(0, y);
          await new Promise((r) => setTimeout(r, 60));
        }
        window.scrollTo(0, 0);
      });
      await page.waitForLoadState("networkidle");
      await page.waitForTimeout(250);
      if (p.action) await p.action(page);
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      if (overflow > 0) console.log(`  OVERFLOW ${p.name} ${locale} ${width}: ${overflow}px`);
      const file = join(outDir, `${p.name}-${locale}-${width}.png`);
      await page.screenshot({ path: file, fullPage: !p.viewportOnly });
      count++;
      console.log(`${res?.status()} ${p.name} ${locale} ${width}`);
      await page.close();
    }
  }
}
await browser.close();
console.log(`${count} screenshots in ${outDir}`);

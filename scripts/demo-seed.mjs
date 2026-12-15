// Creates demo accounts and orders in every interesting state on the LOCAL
// Supabase stack. Refuses to run against anything but localhost.
// Usage: npm run demo:seed
import "dotenv/config";
import { config } from "dotenv";
import { createClient } from "@supabase/supabase-js";
import { DEMO_CUSTOMER, DEMO_CUSTOMER_B, DEMO_ADMIN, DEMO_STAFF, totp, readDemoFile, writeDemoFile } from "./demo-accounts.mjs";

config({ path: ".env.local" });
const URL_ = process.env.NEXT_PUBLIC_SUPABASE_URL;
const PUB = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
const SECRET = process.env.SUPABASE_SECRET_KEY;
if (!URL_ || !PUB || !SECRET) throw new Error("Missing Supabase env in .env.local");
const host = new URL(URL_).hostname;
if (!["127.0.0.1", "localhost"].includes(host)) throw new Error(`Refusing to seed demo data on ${host}`);

const opts = { auth: { persistSession: false, autoRefreshToken: false } };
const admin = createClient(URL_, SECRET, opts);
const secrets = readDemoFile("secrets.json");

async function ensureUser(acc, role) {
  const { data: list } = await admin.auth.admin.listUsers({ perPage: 1000 });
  let user = list.users.find((u) => u.email === acc.email);
  if (!user) {
    const { data, error } = await admin.auth.admin.createUser({
      email: acc.email,
      password: acc.password,
      email_confirm: true,
      user_metadata: { full_name: acc.fullName, language: "ar" },
    });
    if (error) throw error;
    user = data.user;
  }
  const { error } = await admin.from("profiles").update({ full_name: acc.fullName, phone: acc.phone, role }).eq("id", user.id);
  if (error) throw error;
  return user;
}

async function signIn(acc) {
  const c = createClient(URL_, PUB, opts);
  const { error } = await c.auth.signInWithPassword({ email: acc.email, password: acc.password });
  if (error) throw error;
  return c;
}

/** Signs a staff account in at aal2, enrolling TOTP first if needed. */
async function signInStaff(acc, userId) {
  const c = await signIn(acc);
  const { data: factors } = await c.auth.mfa.listFactors();
  let factor = factors.totp.find((f) => f.status === "verified");
  if (factor && !secrets[acc.email]) {
    await admin.auth.admin.mfa.deleteFactor({ userId, id: factor.id });
    factor = undefined;
  }
  if (!factor) {
    for (const f of factors.all) if (f.status !== "verified") await c.auth.mfa.unenroll({ factorId: f.id });
    const { data: enrolled, error } = await c.auth.mfa.enroll({ factorType: "totp", friendlyName: "Demo authenticator" });
    if (error) throw error;
    secrets[acc.email] = enrolled.totp.secret;
    writeDemoFile("secrets.json", secrets);
    const { error: vErr } = await c.auth.mfa.challengeAndVerify({ factorId: enrolled.id, code: totp(enrolled.totp.secret) });
    if (vErr) throw vErr;
    return c;
  }
  const { error } = await c.auth.mfa.challengeAndVerify({ factorId: factor.id, code: totp(secrets[acc.email]) });
  if (error) throw error;
  return c;
}

const must = ({ data, error }) => {
  if (error) throw new Error(error.message + " " + (error.details ?? ""));
  return data;
};

const customer = await ensureUser(DEMO_CUSTOMER, "customer");
const customerB = await ensureUser(DEMO_CUSTOMER_B, "customer");
const adminUser = await ensureUser(DEMO_ADMIN, "admin");
const staffUser = await ensureUser(DEMO_STAFF, "staff");

// Fresh demo orders each run.
must(await admin.from("orders").delete().in("user_id", [customer.id, customerB.id]));
must(await admin.from("addresses").delete().in("user_id", [customer.id, customerB.id]));

const cA = await signIn(DEMO_CUSTOMER);
const cB = await signIn(DEMO_CUSTOMER_B);
const staff = await signInStaff(DEMO_STAFF, staffUser.id);
await signInStaff(DEMO_ADMIN, adminUser.id);

const govs = must(await admin.from("governorates").select("id, slug"));
const gov = (slug) => govs.find((g) => g.slug === slug).id;
const addrA = must(await cA.from("addresses").insert({
  user_id: customer.id, recipient_name: DEMO_CUSTOMER.fullName, governorate_id: gov("cairo"), city: "Nasr City",
  street: "Abbas El Akkad St.", building: "14", floor: "3", apartment: "7", landmark: "Next to City Stars", is_default: true,
}).select("id").single());
const addrB = must(await cB.from("addresses").insert({
  user_id: customerB.id, recipient_name: DEMO_CUSTOMER_B.fullName, governorate_id: gov("alexandria"), city: "Smouha",
  street: "Victor Emmanuel St.", building: "22", is_default: true,
}).select("id").single());

const products = must(await admin.from("products").select("id, slug, price_min, price_max").eq("status", "published"));
const P = (slug) => products.find((p) => p.slug === slug);
const providers = must(await admin.from("providers").select("id, name"));
const prov = (name) => providers.find((p) => p.name === name).id;

async function order(client, addressId, lines, note) {
  return must(await client.rpc("create_order", {
    p_address_id: addressId,
    p_items: lines.map(([slug, quantity]) => ({ productId: P(slug).id, quantity })),
    p_customer_note: note ?? null,
    p_idempotency_key: crypto.randomUUID(),
  }));
}
async function items(orderId) {
  const rows = must(await staff.from("order_items").select("id, product_id").eq("order_id", orderId));
  const bySlug = {};
  for (const r of rows) bySlug[products.find((p) => p.id === r.product_id).slug] = r.id;
  return bySlug;
}

// 1. Requested, waiting for price (oldest, over 24 h)
const requested = await order(cA, addrA.id, [["ortholine-wrist-splint", 1]], "Right hand please.");
must(await admin.from("orders").update({ created_at: new Date(Date.now() - 30 * 3600e3).toISOString(), status_changed_at: new Date(Date.now() - 30 * 3600e3).toISOString() }).eq("id", requested.id));

// 2. Checking price (for the admin quote editor)
const checking = await order(cA, addrA.id, [["kinetra-duo-tens-ems", 1], ["ortholine-soft-cervical-collar", 2]], "Please call after 5 pm.");
must(await staff.rpc("set_order_status", { p_order_id: checking.id, p_status: "checking" }));

// 3. Quoted within range
const quoted = await order(cA, addrA.id, [["medora-sonic-3-ultrasound", 1], ["vitalis-resistance-band-set", 2]]);
{
  const it = await items(quoted.id);
  must(await staff.rpc("send_quote", {
    p_order_id: quoted.id,
    p_items: [
      { orderItemId: it["medora-sonic-3-ultrasound"], isAvailable: true, unitPrice: 2650000, providerId: prov("Nile Medical Supplies"), unitCost: 2300000 },
      { orderItemId: it["vitalis-resistance-band-set"], isAvailable: true, unitPrice: 52000, providerId: prov("Delta Ortho Trading"), unitCost: 41000 },
    ],
    p_delivery_fee: 10000,
    p_expires_in_hours: 48,
    p_customer_note: "Both items are in stock. Delivery within 3 working days.",
  }));
}

// 4. Quoted above range, with an unavailable item
const above = await order(cA, addrA.id, [["ortholine-hinged-knee-brace", 2], ["ortholine-lumbar-support", 1], ["vitalis-foam-roller-45", 1]]);
{
  const it = await items(above.id);
  must(await staff.rpc("send_quote", {
    p_order_id: above.id,
    p_items: [
      { orderItemId: it["ortholine-hinged-knee-brace"], isAvailable: true, unitPrice: 175000, providerId: prov("Delta Ortho Trading"), unitCost: 150000 },
      { orderItemId: it["ortholine-lumbar-support"], isAvailable: false },
      { orderItemId: it["vitalis-foam-roller-45"], isAvailable: true, unitPrice: 45000 },
    ],
    p_delivery_fee: 10000,
    p_expires_in_hours: 30,
    p_customer_note: "The knee brace price went up this month. The lumbar belt is out of stock until January.",
  }));
}

// 5. Accepted
const accepted = await order(cA, addrA.id, [["vitalis-balance-board", 1]]);
{
  const it = await items(accepted.id);
  const q = must(await staff.rpc("send_quote", {
    p_order_id: accepted.id,
    p_items: [{ orderItemId: it["vitalis-balance-board"], isAvailable: true, unitPrice: 110000, providerId: prov("Delta Ortho Trading"), unitCost: 90000 }],
    p_delivery_fee: 10000, p_expires_in_hours: 48,
  }));
  must(await cA.rpc("accept_quote", { p_quote_id: q.id }));
}

// 6. Expired
const expired = await order(cA, addrA.id, [["kinetra-sonohome-portable", 1]]);
{
  const it = await items(expired.id);
  const q = must(await staff.rpc("send_quote", {
    p_order_id: expired.id,
    p_items: [{ orderItemId: it["kinetra-sonohome-portable"], isAvailable: true, unitPrice: 720000 }],
    p_delivery_fee: 10000, p_expires_in_hours: 1,
  }));
  must(await admin.from("quotes").update({ expires_at: new Date(Date.now() - 60e3).toISOString() }).eq("id", q.id));
  must(await admin.rpc("expire_quotes"));
}

// Customer B: one request (used to prove A cannot see it)
const other = await order(cB, addrB.id, [["lumora-lllt-handheld", 1]], "For my clinic in Smouha.");

const editProduct = P("medora-sonic-3-ultrasound").id;
writeDemoFile("ids.json", {
  requestedOrder: requested.id,
  checkingOrder: checking.id,
  quotedOrder: quoted.id,
  aboveOrder: above.id,
  acceptedOrder: accepted.id,
  expiredOrder: expired.id,
  otherCustomerOrder: other.id,
  editProduct,
  cart: [
    { productId: P("medora-sonic-3-ultrasound").id, slug: "medora-sonic-3-ultrasound", quantity: 1 },
    { productId: P("ortholine-hinged-knee-brace").id, slug: "ortholine-hinged-knee-brace", quantity: 2 },
    { productId: P("ortholine-wrist-splint").id, slug: "ortholine-wrist-splint", quantity: 1 },
  ],
});
console.log("Demo data ready. Accounts:");
for (const a of [DEMO_CUSTOMER, DEMO_CUSTOMER_B, DEMO_ADMIN, DEMO_STAFF]) console.log(`  ${a.email} / ${a.password}`);
console.log("TOTP secrets for admin and staff are in .demo/secrets.json");

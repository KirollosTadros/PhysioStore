// Order requests and quotes: ORD-5..7, QUO-1..7, section 4 and acceptance tests 2, 3, 7-10, 12.
import { randomUUID } from "node:crypto";
import { beforeAll, describe, expect, it } from "vitest";
import { makeUser, orderItems, placeOrder, productId, service, sql, type TestUser } from "../helpers";

let customer: TestUser & { addressId?: string };
let staff: TestUser;
let admin: TestUser;

beforeAll(async () => {
  [customer, staff, admin] = await Promise.all([makeUser(), makeUser({ role: "staff" }), makeUser({ role: "admin" })]);
});

async function quote(orderId: string, opts: { price?: (maxPrice: number) => number; hours?: number; unavailable?: boolean } = {}) {
  const items = await orderItems(orderId);
  return staff.client.rpc("send_quote", {
    p_order_id: orderId,
    p_items: items.map((i, idx) => ({
      orderItemId: i.id,
      isAvailable: !(opts.unavailable && idx === 0 && items.length > 1),
      unitPrice: opts.price ? opts.price(i.price_max) : i.price_max - 100,
      unitCost: 100,
    })),
    p_delivery_fee: 10000,
    p_expires_in_hours: opts.hours ?? 48,
    p_customer_note: "test",
  });
}

describe("creating an order request", () => {
  it("computes the estimate from database prices (ORD-5)", async () => {
    const p = await productId("ortholine-hinged-knee-brace");
    const { data, error } = await placeOrder(customer, [["ortholine-hinged-knee-brace", 2]]);
    expect(error).toBeNull();
    expect(data.estimateMin).toBe(2 * p.price_min);
    expect(data.estimateMax).toBe(2 * p.price_max);
    expect(data.status).toBe("requested");
    expect(data.number).toMatch(/^PS-\d+$/);
  });

  it("ignores any price sent by the browser (ORD-5)", async () => {
    const p = await productId("ortholine-wrist-splint");
    const { data } = await customer.client.rpc("create_order", {
      p_address_id: customer.addressId,
      p_items: [{ productId: p.id, quantity: 1, priceMin: 1, priceMax: 1 }],
      p_customer_note: null,
      p_idempotency_key: randomUUID(),
    });
    expect(data.estimateMin).toBe(p.price_min);
  });

  it("snapshots names, ranges and the address (ORD-6)", async () => {
    const { data } = await placeOrder(customer, [["vitalis-foam-roller-45", 1]]);
    const items = await service.from("order_items").select("name_en, name_ar, price_min, price_max").eq("order_id", data.id);
    expect(items.data![0].name_en).toContain("Foam Roller");
    const o = await service.from("orders").select("address_snapshot").eq("id", data.id).single();
    expect(o.data!.address_snapshot.city).toBe("Nasr City");
    expect(o.data!.address_snapshot.governorateEn).toBe("Cairo");
  });

  it("submitting twice with the same key creates one order (ORD-7, acceptance 3)", async () => {
    const key = randomUUID();
    const [r1, r2] = await Promise.all([
      placeOrder(customer, [["ortholine-soft-cervical-collar", 1]], key),
      placeOrder(customer, [["ortholine-soft-cervical-collar", 1]], key),
    ]);
    expect(r1.error).toBeNull();
    expect(r2.error).toBeNull();
    expect(r1.data.id).toBe(r2.data.id);
    const { count } = await service.from("orders").select("id", { count: "exact", head: true }).eq("user_id", customer.id).eq("idempotency_key", key);
    expect(count).toBe(1);
  });

  it("an unverified customer cannot submit an order (acceptance 2)", async () => {
    const u = await makeUser({ confirmed: false });
    const { error } = await placeOrder(u, [["ortholine-wrist-splint", 1]]);
    expect(error?.message).toBe("EMAIL_NOT_VERIFIED");
  });

  it("a customer without phone and address cannot submit (ACC-2)", async () => {
    const u = await makeUser({ complete: false });
    const { error } = await u.client.rpc("create_order", {
      p_address_id: randomUUID(),
      p_items: [{ productId: (await productId("ortholine-wrist-splint")).id, quantity: 1 }],
      p_customer_note: null,
      p_idempotency_key: randomUUID(),
    });
    expect(error?.message).toBe("PROFILE_INCOMPLETE");
  });

  it("rejects drafts, bad quantities and other customers' addresses", async () => {
    const draft = await service.from("products").select("id").eq("slug", "kinetra-ems-pro-draft").single();
    const r1 = await customer.client.rpc("create_order", { p_address_id: customer.addressId, p_items: [{ productId: draft.data!.id, quantity: 1 }], p_customer_note: null, p_idempotency_key: randomUUID() });
    expect(r1.error?.message).toBe("PRODUCT_UNAVAILABLE");
    const r2 = await placeOrder(customer, [["ortholine-wrist-splint", 0]]);
    expect(r2.error?.message).toBe("VALIDATION_ERROR");
    const other = await makeUser();
    const r3 = await customer.client.rpc("create_order", { p_address_id: other.addressId, p_items: [{ productId: (await productId("ortholine-wrist-splint")).id, quantity: 1 }], p_customer_note: null, p_idempotency_key: randomUUID() });
    expect(r3.error?.message).toBe("VALIDATION_ERROR");
  });

  it("saves the order and its emails together (acceptance 10)", async () => {
    const { data } = await placeOrder(customer, [["ortholine-wrist-splint", 1]]);
    const rows = await sql<{ type: string; status: string }>("select type, status from email_outbox where data->>'orderId' = $1", [data.id]);
    expect(rows.map((r) => r.type).sort()).toEqual(["order_requested_customer", "order_requested_staff"]);
    expect(rows.every((r) => r.status === "pending")).toBe(true);
  });
});

describe("quotes", () => {
  it("computes the total on the server and excludes unavailable items (QUO-1, QUO-3)", async () => {
    const { data: o } = await placeOrder(customer, [["ortholine-hinged-knee-brace", 2], ["ortholine-lumbar-support", 1]]);
    const items = await orderItems(o.id);
    const knee = items.find((i) => i.quantity === 2)!;
    const belt = items.find((i) => i.quantity === 1)!;
    const { data: q, error } = await staff.client.rpc("send_quote", {
      p_order_id: o.id,
      p_items: [
        { orderItemId: knee.id, isAvailable: true, unitPrice: 150000 },
        { orderItemId: belt.id, isAvailable: false },
      ],
      p_delivery_fee: 10000,
      p_expires_in_hours: 48,
    });
    expect(error).toBeNull();
    expect(q.total).toBe(2 * 150000 + 10000);
  });

  it("flags a price above the estimate (QUO-4, acceptance 7)", async () => {
    const { data: o } = await placeOrder(customer, [["ortholine-hinged-knee-brace", 1]]);
    await quote(o.id, { price: (max) => max + 5000 });
    const { data } = await customer.client.from("quote_items").select("is_above_range, unit_price").eq("quote_id", (await customer.client.from("quotes").select("id").eq("order_id", o.id).single()).data!.id);
    expect(data![0].is_above_range).toBe(true);
  });

  it("customers never see provider or cost data on their quote (acceptance 5)", async () => {
    const { data: o } = await placeOrder(customer, [["ortholine-hinged-knee-brace", 1]]);
    await quote(o.id);
    const { data } = await customer.client.from("quotes").select("*, quote_items(*)").eq("order_id", o.id);
    const json = JSON.stringify(data);
    expect(json).not.toMatch(/unit_cost|provider/);
    const costs = await customer.client.from("quote_costs").select("*");
    expect(costs.data ?? []).toEqual([]);
  });

  it("accepting moves the order to accepted in one step (QUO-5)", async () => {
    const { data: o } = await placeOrder(customer, [["ortholine-wrist-splint", 1]]);
    const { data: q } = await quote(o.id);
    const r = await customer.client.rpc("accept_quote", { p_quote_id: q.id });
    expect(r.error).toBeNull();
    const { data } = await service.from("orders").select("status").eq("id", o.id).single();
    expect(data!.status).toBe("accepted");
    // Cannot accept twice
    expect((await customer.client.rpc("accept_quote", { p_quote_id: q.id })).error?.message).toBe("INVALID_STATUS");
  });

  it("a replaced quote can no longer be accepted (QUO-6, acceptance 9)", async () => {
    const { data: o } = await placeOrder(customer, [["ortholine-wrist-splint", 1]]);
    const { data: q1 } = await quote(o.id);
    const { data: q2 } = await quote(o.id, { price: (m) => m - 500 });
    expect(q2.version).toBe(2);
    expect((await customer.client.rpc("accept_quote", { p_quote_id: q1.id })).error?.message).toBe("QUOTE_REPLACED");
    expect((await customer.client.rpc("accept_quote", { p_quote_id: q2.id })).error).toBeNull();
    const versions = await service.from("quotes").select("version, status").eq("order_id", o.id).order("version");
    expect(versions.data).toEqual([{ version: 1, status: "replaced" }, { version: 2, status: "accepted" }]);
  });

  it("an expired quote cannot be accepted, even before the job runs (QUO-7, acceptance 8)", async () => {
    const { data: o } = await placeOrder(customer, [["ortholine-wrist-splint", 1]]);
    const { data: q } = await quote(o.id, { hours: 1 });
    await service.from("quotes").update({ expires_at: new Date(Date.now() - 1000).toISOString() }).eq("id", q.id);
    expect((await customer.client.rpc("accept_quote", { p_quote_id: q.id })).error?.message).toBe("QUOTE_EXPIRED");
    // The scheduled job then expires it, and the customer can ask for a fresh price.
    await service.rpc("expire_quotes");
    const { data: after } = await service.from("orders").select("status").eq("id", o.id).single();
    expect(after!.status).toBe("expired");
    expect((await customer.client.rpc("request_requote", { p_order_id: o.id })).error).toBeNull();
    const { data: again } = await service.from("orders").select("status").eq("id", o.id).single();
    expect(again!.status).toBe("checking");
  });

  it("sends a reminder once, 12 hours before expiry", async () => {
    const { data: o } = await placeOrder(customer, [["ortholine-wrist-splint", 1]]);
    const { data: q } = await quote(o.id, { hours: 48 });
    await service.from("quotes").update({ expires_at: new Date(Date.now() + 6 * 3600e3).toISOString(), created_at: new Date(Date.now() - 40 * 3600e3).toISOString() }).eq("id", q.id);
    await service.rpc("expire_quotes");
    await service.rpc("expire_quotes");
    const rows = await sql("select 1 from email_outbox where type = 'quote_reminder' and data->>'quoteId' = $1", [q.id]);
    expect(rows.length).toBe(1);
  });

  it("customers cannot send quotes or change statuses", async () => {
    const { data: o } = await placeOrder(customer, [["ortholine-wrist-splint", 1]]);
    expect((await customer.client.rpc("set_order_status", { p_order_id: o.id, p_status: "checking" })).error?.message).toBe("FORBIDDEN");
    const items = await orderItems(o.id);
    const r = await customer.client.rpc("send_quote", { p_order_id: o.id, p_items: [{ orderItemId: items[0].id, isAvailable: true, unitPrice: 1 }], p_delivery_fee: 0, p_expires_in_hours: 48 });
    expect(r.error?.message).toBe("FORBIDDEN");
  });
});

describe("status changes (section 4, M5 done-when)", () => {
  it("accepts every valid fulfilment step", async () => {
    const { data: o } = await placeOrder(customer, [["ortholine-wrist-splint", 1]]);
    const { data: q } = await quote(o.id);
    await customer.client.rpc("accept_quote", { p_quote_id: q.id });
    for (const s of ["preparing", "shipped", "delivered"]) {
      const r = await staff.client.rpc("set_order_status", { p_order_id: o.id, p_status: s });
      expect(r.error).toBeNull();
    }
    const ev = await service.from("order_events").select("to_status").eq("order_id", o.id).order("created_at");
    expect(ev.data!.map((e) => e.to_status)).toEqual(["requested", "checking", "quoted", "accepted", "preparing", "shipped", "delivered"]);
  });

  it.each([
    ["requested", "shipped"],
    ["requested", "delivered"],
    ["requested", "preparing"],
  ])("rejects %s -> %s", async (_from, to) => {
    const { data: o } = await placeOrder(customer, [["ortholine-wrist-splint", 1]]);
    expect((await staff.client.rpc("set_order_status", { p_order_id: o.id, p_status: to })).error?.message).toBe("INVALID_STATUS");
  });

  it("rejects invalid moves even for direct writes with the secret key", async () => {
    const { data: o } = await placeOrder(customer, [["ortholine-wrist-splint", 1]]);
    const { error } = await service.from("orders").update({ status: "delivered" }).eq("id", o.id);
    expect(error?.message).toBe("INVALID_STATUS");
  });

  it("customers cancel only before a quote; only admins cancel accepted orders", async () => {
    const { data: o1 } = await placeOrder(customer, [["ortholine-wrist-splint", 1]]);
    expect((await customer.client.rpc("cancel_order", { p_order_id: o1.id })).error).toBeNull();

    const { data: o2 } = await placeOrder(customer, [["ortholine-wrist-splint", 1]]);
    const { data: q2 } = await quote(o2.id);
    expect((await customer.client.rpc("cancel_order", { p_order_id: o2.id })).error?.message).toBe("INVALID_STATUS");
    await customer.client.rpc("accept_quote", { p_quote_id: q2.id });
    expect((await staff.client.rpc("cancel_order", { p_order_id: o2.id })).error?.message).toBe("INVALID_STATUS");
    expect((await admin.client.rpc("cancel_order", { p_order_id: o2.id, p_reason: "Customer called" })).error).toBeNull();
  });
});

describe("archiving products (CAT-7, acceptance 12)", () => {
  it("does not change existing orders", async () => {
    const { data: created } = await admin.client
      .from("products")
      .insert({ slug: `test-${randomUUID().slice(0, 8)}`, name_ar: "منتج اختبار", name_en: "Test product", short_ar: "قصير", short_en: "Short", description_ar: "وصف", description_en: "Description", price_min: 10000, price_max: 20000 })
      .select("id")
      .single();
    const cat = await service.from("categories").select("id").eq("slug", "exercise").single();
    await admin.client.from("product_images").insert({ product_id: created!.id, path: "/samples/vitalis-foam-roller-45.svg" });
    await admin.client.from("product_categories").insert({ product_id: created!.id, category_id: cat.data!.id });
    expect((await admin.client.from("products").update({ status: "published" }).eq("id", created!.id)).error).toBeNull();

    const { data: o } = await customer.client.rpc("create_order", { p_address_id: customer.addressId, p_items: [{ productId: created!.id, quantity: 1 }], p_customer_note: null, p_idempotency_key: randomUUID() });
    await admin.client.from("products").update({ status: "archived", name_en: "Renamed later", price_min: 99900, price_max: 99900 }).eq("id", created!.id);
    const { data: items } = await customer.client.from("order_items").select("name_en, price_min, price_max").eq("order_id", o.id);
    expect(items).toEqual([{ name_en: "Test product", price_min: 10000, price_max: 20000 }]);
  });

  it("refuses to publish an incomplete product (CAT-6)", async () => {
    const { data } = await admin.client.from("products").insert({ slug: `inc-${randomUUID().slice(0, 8)}`, name_en: "Only English" }).select("id").single();
    const { error } = await admin.client.from("products").update({ status: "published" }).eq("id", data!.id);
    expect(error?.message).toBe("PRODUCT_INCOMPLETE");
    expect(error?.details).toContain("name_ar");
    expect(error?.details).toContain("images");
  });
});

describe("search (SRC-1..4, acceptance 11)", () => {
  it.each([
    ["اجهزه", "kinetra-duo-tens-ems"],
    ["دعامه", "ortholine-hinged-knee-brace"],
    ["ultrasond", "medora-sonic-3-ultrasound"],
    ["SONIC-3", "medora-sonic-3-ultrasound"],
    ["kinetra", "kinetra-sonohome-portable"],
    ["سونيك ٣", "medora-sonic-3-ultrasound"], // D9: Arabic-Indic digits typed in search
    ["HIL ۱۲", "lumora-hil-12-laser"], // Persian keyboard digits
  ])("%s finds %s", async (q, slug) => {
    const { data } = await service.rpc("catalog_products", { p_q: q });
    expect(data.items.map((i: { slug: string }) => i.slug)).toContain(slug);
  });
  it("price filter matches overlapping ranges (CAT-5)", async () => {
    // Knee brace is EGP 1,200 - 1,600; a 1,500 - 5,000 filter overlaps it.
    const { data } = await service.rpc("catalog_products", { p_min: 150000, p_max: 500000 });
    expect(data.items.map((i: { slug: string }) => i.slug)).toContain("ortholine-hinged-knee-brace");
    const { data: none } = await service.rpc("catalog_products", { p_min: 170000, p_max: 200000 });
    expect(none.items.map((i: { slug: string }) => i.slug)).not.toContain("ortholine-hinged-knee-brace");
  });
});

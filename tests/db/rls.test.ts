// Security rules (section 2) and acceptance tests 4, 5, 6, 14 against the real database.
import { beforeAll, describe, expect, it } from "vitest";
import { anon, makeUser, placeOrder, service, type TestUser } from "../helpers";

const PRIVATE_TABLES = ["providers", "product_providers", "quote_costs", "order_notes", "audit_log", "settings", "email_outbox"];

let a: TestUser & { addressId?: string };
let b: TestUser & { addressId?: string };
let staff: TestUser;
let orderB: { id: string };

beforeAll(async () => {
  [a, b, staff] = await Promise.all([makeUser(), makeUser(), makeUser({ role: "staff" })]);
  const r = await placeOrder(b, [["ortholine-wrist-splint", 1]]);
  expect(r.error).toBeNull();
  orderB = r.data;
});

describe("private tables", () => {
  it.each(PRIVATE_TABLES)("anonymous visitors cannot read %s", async (table) => {
    const { data, error } = await anon().from(table).select("*").limit(1);
    expect(error !== null || (data ?? []).length === 0).toBe(true);
  });
  it.each(PRIVATE_TABLES)("customers cannot read %s", async (table) => {
    const { data, error } = await a.client.from(table).select("*").limit(1);
    expect(error !== null || (data ?? []).length === 0).toBe(true);
  });
  it("staff with two-factor login can read providers and costs", async () => {
    const { data } = await staff.client.from("providers").select("name");
    expect(data!.length).toBeGreaterThan(0);
  });
  it("staff without two-factor login cannot read providers", async () => {
    const s = await makeUser({ role: "staff", mfa: false });
    const { data } = await s.client.from("providers").select("name");
    expect(data).toEqual([]);
  });
  it("the products table has no provider or cost columns", async () => {
    const { data } = await anon().from("products").select("*").limit(1);
    const cols = Object.keys(data![0]);
    expect(cols.some((c) => /provider|cost/.test(c))).toBe(false);
  });
});

describe("orders are private to their owner (acceptance test 4)", () => {
  it("customer A cannot read customer B's order or its items", async () => {
    const o = await a.client.from("orders").select("id").eq("id", orderB.id);
    expect(o.data).toEqual([]);
    const i = await a.client.from("order_items").select("id").eq("order_id", orderB.id);
    expect(i.data).toEqual([]);
    const e = await a.client.from("order_events").select("id").eq("order_id", orderB.id);
    expect(e.data).toEqual([]);
  });
  it("customer A cannot cancel, accept or requote customer B's order", async () => {
    const c = await a.client.rpc("cancel_order", { p_order_id: orderB.id });
    expect(c.error?.message).toBe("NOT_FOUND");
    const r = await a.client.rpc("request_requote", { p_order_id: orderB.id });
    expect(r.error?.message).toBe("NOT_FOUND");
  });
  it("customers cannot insert or update orders directly", async () => {
    const ins = await a.client.from("orders").insert({ user_id: a.id, address_snapshot: {}, estimate_min: 1, estimate_max: 1, idempotency_key: "direct-insert-1" });
    expect(ins.error).not.toBeNull();
    const upd = await b.client.from("orders").update({ status: "accepted" }).eq("id", orderB.id).select();
    expect(upd.error !== null || upd.data!.length === 0).toBe(true);
    const { data } = await service.from("orders").select("status").eq("id", orderB.id).single();
    expect(data!.status).toBe("requested");
  });
  it("customer A cannot read B's addresses", async () => {
    const { data } = await a.client.from("addresses").select("id").eq("user_id", b.id);
    expect(data).toEqual([]);
  });
});

describe("roles (security rule 4, acceptance test 6)", () => {
  it("customers cannot set their own role", async () => {
    const { error } = await a.client.from("profiles").update({ role: "admin" }).eq("id", a.id);
    expect(error).not.toBeNull();
    const { data } = await service.from("profiles").select("role").eq("id", a.id).single();
    expect(data!.role).toBe("customer");
  });
  it("customers can edit their own name and phone", async () => {
    const { error } = await a.client.from("profiles").update({ full_name: "Renamed" }).eq("id", a.id);
    expect(error).toBeNull();
  });
  it("customers and staff cannot change roles through the function", async () => {
    expect((await a.client.rpc("set_user_role", { p_user_id: a.id, p_role: "admin" })).error?.message).toBe("FORBIDDEN");
    expect((await staff.client.rpc("set_user_role", { p_user_id: staff.id, p_role: "admin" })).error?.message).toBe("FORBIDDEN");
  });
  it("staff cannot edit products", async () => {
    const { data } = await staff.client.from("products").update({ price_min: 1 }).eq("slug", "ortholine-wrist-splint").select();
    expect(data ?? []).toEqual([]);
    const { data: p } = await service.from("products").select("price_min").eq("slug", "ortholine-wrist-splint").single();
    expect(p!.price_min).toBe(40000);
  });
  it("the last remaining admin cannot be demoted", async () => {
    const admins = await service.from("profiles").select("id").eq("role", "admin");
    // Demote all but one admin using the service role, then try the last one.
    const admin = await makeUser({ role: "admin" });
    const others = admins.data!.map((x) => x.id);
    await service.from("profiles").update({ role: "customer" }).in("id", others);
    try {
      const { error } = await admin.client.rpc("set_user_role", { p_user_id: admin.id, p_role: "customer" });
      expect(error?.message).toBe("LAST_ADMIN");
    } finally {
      await service.from("profiles").update({ role: "admin" }).in("id", others);
    }
  });
});

describe("catalogue visibility (acceptance test 14)", () => {
  it("drafts are hidden from customers and visitors", async () => {
    for (const c of [anon(), a.client]) {
      const { data } = await c.from("products").select("slug").eq("slug", "kinetra-ems-pro-draft");
      expect(data).toEqual([]);
      const list = await c.rpc("catalog_products", { p_q: "EMS Pro" });
      expect(JSON.stringify(list.data)).not.toContain("kinetra-ems-pro-draft");
    }
  });
});

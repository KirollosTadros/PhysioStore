// ACC-2/4/6/7 through /api/v1/me with Bearer tokens.
import { beforeAll, describe, expect, it } from "vitest";
import { makeUser, orderItems, placeOrder, service, sql, type TestUser } from "../helpers";
import * as meRoute from "@/app/api/v1/me/route";
import * as addressesRoute from "@/app/api/v1/me/addresses/route";
import * as addressRoute from "@/app/api/v1/me/addresses/[id]/route";

const BASE = "http://localhost:3000/api/v1";
const req = (path: string, init: RequestInit & { token?: string; json?: unknown } = {}) => {
  const headers = new Headers(init.headers);
  if (init.token) headers.set("authorization", `Bearer ${init.token}`);
  let body = init.body;
  if (init.json !== undefined) {
    headers.set("content-type", "application/json");
    body = JSON.stringify(init.json);
  }
  return new Request(BASE + path, { ...init, headers, body });
};
const noParams = { params: Promise.resolve({}) };
const idParams = (id: string) => ({ params: Promise.resolve({ id }) });
const address = { governorateId: 1, city: "Heliopolis", street: "Baghdad St", building: "12", floor: "3" };

let a: TestUser & { addressId?: string };
let b: TestUser & { addressId?: string };
let fresh: TestUser;

beforeAll(async () => {
  [a, b, fresh] = await Promise.all([makeUser(), makeUser(), makeUser({ complete: false })]);
});

describe("/me", () => {
  it("lists what a new account still needs (ACC-2)", async () => {
    const res = await meRoute.GET(req("/me", { token: fresh.token }), noParams);
    const { data } = await res.json();
    expect(data.profileComplete).toBe(false);
    expect(data.missing).toEqual(["fullName", "phone", "address"]);
    expect(data.role).toBe("customer");
  });

  it("normalises Egyptian mobiles to +201XXXXXXXXX (ACC-4)", async () => {
    const res = await meRoute.PATCH(req("/me", { method: "PATCH", token: fresh.token, json: { fullName: "  Mona Adel ", phone: "٠١٠١٢٣٤٥٦٧٨" } }), noParams);
    const { data } = await res.json();
    expect(res.status).toBe(200);
    expect(data.fullName).toBe("Mona Adel");
    expect(data.phone).toBe("+201012345678");
    expect(data.missing).toEqual(["address"]);
  });

  it("rejects an invalid phone with a field error", async () => {
    const res = await meRoute.PATCH(req("/me", { method: "PATCH", token: fresh.token, json: { phone: "0123" } }), noParams);
    expect(res.status).toBe(400);
    expect((await res.json()).error.fields.phone).toBe("invalid_phone");
  });

  it("a customer cannot set their own role, through the API or directly", async () => {
    const res = await meRoute.PATCH(req("/me", { method: "PATCH", token: a.token, json: { role: "admin" } }), noParams);
    expect(res.status).toBe(400);
    const direct = await a.client.from("profiles").update({ role: "admin" }).eq("id", a.id);
    expect(direct.error).not.toBeNull();
    const [row] = await sql<{ role: string }>("select role from public.profiles where id = $1", [a.id]);
    expect(row.role).toBe("customer");
  });

  it("requires sign-in", async () => {
    expect((await meRoute.GET(req("/me"), noParams)).status).toBe(401);
  });
});

describe("/me/addresses", () => {
  it("first address becomes the default; a new default replaces the old one (ACC-6)", async () => {
    const first = await (await addressesRoute.POST(req("/me/addresses", { method: "POST", token: fresh.token, json: address }), noParams)).json();
    expect(first.data.isDefault).toBe(true);
    const second = await addressesRoute.POST(req("/me/addresses", { method: "POST", token: fresh.token, json: { ...address, street: "Second St", isDefault: true } }), noParams);
    expect(second.status).toBe(201);
    const list = (await (await addressesRoute.GET(req("/me/addresses", { token: fresh.token }), noParams)).json()).data;
    expect(list).toHaveLength(2);
    expect(list.filter((x: { isDefault: boolean }) => x.isDefault)).toHaveLength(1);
    expect(list[0].street).toBe("Second St");

    // Switching back to the first one.
    const sw = await addressRoute.PATCH(req(`/me/addresses/${first.data.id}`, { method: "PATCH", token: fresh.token, json: { isDefault: true } }), idParams(first.data.id));
    expect(sw.status).toBe(200);
    const after = (await (await addressesRoute.GET(req("/me/addresses", { token: fresh.token }), noParams)).json()).data;
    expect(after.find((x: { isDefault: boolean }) => x.isDefault).id).toBe(first.data.id);

    // Deleting the default promotes the other one.
    await addressRoute.DELETE(req(`/me/addresses/${first.data.id}`, { method: "DELETE", token: fresh.token }), idParams(first.data.id));
    const last = (await (await addressesRoute.GET(req("/me/addresses", { token: fresh.token }), noParams)).json()).data;
    expect(last).toHaveLength(1);
    expect(last[0].isDefault).toBe(true);

    const me = (await (await meRoute.GET(req("/me", { token: fresh.token }), noParams)).json()).data;
    expect(me.profileComplete).toBe(true);
  });

  it("validates required fields (ACC-5)", async () => {
    const res = await addressesRoute.POST(req("/me/addresses", { method: "POST", token: a.token, json: { governorateId: 1, city: "", street: "x" } }), noParams);
    expect(res.status).toBe(400);
    const { fields } = (await res.json()).error;
    expect(Object.keys(fields)).toEqual(expect.arrayContaining(["city", "building"]));
    const bad = await addressesRoute.POST(req("/me/addresses", { method: "POST", token: a.token, json: { ...address, governorateId: 9999 } }), noParams);
    expect((await bad.json()).error.fields.governorateId).toBe("invalid");
  });

  it("customer B cannot see, edit or delete customer A's address", async () => {
    const list = (await (await addressesRoute.GET(req("/me/addresses", { token: b.token }), noParams)).json()).data;
    expect(list.map((x: { id: string }) => x.id)).not.toContain(a.addressId);
    const edit = await addressRoute.PATCH(req(`/me/addresses/${a.addressId}`, { method: "PATCH", token: b.token, json: { city: "Hacked" } }), idParams(a.addressId!));
    expect(edit.status).toBe(404);
    const del = await addressRoute.DELETE(req(`/me/addresses/${a.addressId}`, { method: "DELETE", token: b.token }), idParams(a.addressId!));
    expect(del.status).toBe(404);
    const [row] = await sql<{ city: string }>("select city from public.addresses where id = $1", [a.addressId]);
    expect(row.city).toBe("Nasr City");
    // Moving an address to another user is refused too.
    const move = await b.client.from("addresses").update({ user_id: b.id }).eq("id", a.addressId!).select();
    expect(move.data ?? []).toHaveLength(0);
  });
});

describe("account deletion (ACC-7)", () => {
  it("needs explicit confirmation", async () => {
    const res = await meRoute.DELETE(req("/me", { method: "DELETE", token: b.token, json: {} }), noParams);
    expect(res.status).toBe(400);
  });

  it("is refused while an accepted order is in progress", async () => {
    const u = await makeUser();
    const order = (await placeOrder(u, [["ortholine-wrist-splint", 1]])).data.id;
    const staff = await makeUser({ role: "staff" });
    const [item] = await orderItems(order);
    const sent = await staff.client.rpc("send_quote", {
      p_order_id: order,
      p_items: [{ orderItemId: item.id, isAvailable: true, unitPrice: 50000 }],
      p_delivery_fee: 0,
      p_expires_in_hours: 48,
    });
    expect(sent.error).toBeNull();
    const [q] = await sql<{ id: string }>("select id from public.quotes where order_id = $1 and status = 'active'", [order]);
    expect((await u.client.rpc("accept_quote", { p_quote_id: q.id })).error).toBeNull();
    const res = await meRoute.DELETE(req("/me", { method: "DELETE", token: u.token, json: { confirm: true } }), noParams);
    expect(res.status).toBe(409);
    expect((await res.json()).error.code).toBe("ACTIVE_ORDERS");
  });

  it("deletes the account, closes open requests and keeps the order snapshot", async () => {
    const u = await makeUser();
    const order = (await placeOrder(u, [["ortholine-wrist-splint", 1]])).data.id;
    const res = await meRoute.DELETE(req("/me", { method: "DELETE", token: u.token, json: { confirm: true } }), noParams);
    expect(res.status).toBe(200);
    const { data } = await service.auth.admin.getUserById(u.id);
    expect(data.user).toBeNull();
    const [o] = await sql<{ user_id: string | null; status: string; address_snapshot: unknown }>("select user_id, status, address_snapshot from public.orders where id = $1", [order]);
    expect(o.user_id).toBeNull();
    expect(o.status).toBe("cancelled");
    expect(o.address_snapshot).toBeTruthy();
    expect(await sql("select 1 from public.addresses where user_id = $1", [u.id])).toHaveLength(0);
  });

  it("the last admin cannot delete their account", async () => {
    const admins = await sql<{ id: string }>("select id from public.profiles where role = 'admin'");
        const admin = await makeUser({ role: "admin" });
    const others = admins.map((r) => r.id);
    await sql("update public.profiles set role = 'staff' where id = any($1::uuid[])", [others]);
    try {
      const res = await meRoute.DELETE(req("/me", { method: "DELETE", token: admin.token, json: { confirm: true } }), noParams);
      expect(res.status).toBe(409);
      expect((await res.json()).error.code).toBe("LAST_ADMIN");
    } finally {
      await sql("update public.profiles set role = 'admin' where id = any($1::uuid[])", [others]);
    }
  });
});

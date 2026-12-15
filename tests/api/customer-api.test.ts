// /api/v1 called the way the mobile apps will: Authorization: Bearer <token>.
import { randomUUID } from "node:crypto";
import { beforeAll, describe, expect, it } from "vitest";
import { makeUser, orderItems, sql, placeOrder, productId, type TestUser } from "../helpers";
import * as ordersRoute from "@/app/api/v1/orders/route";
import * as orderRoute from "@/app/api/v1/orders/[id]/route";
import * as acceptRoute from "@/app/api/v1/quotes/[id]/accept/route";
import * as productsRoute from "@/app/api/v1/products/route";
import * as productRoute from "@/app/api/v1/products/[slug]/route";
import * as suggestionsRoute from "@/app/api/v1/search/suggestions/route";

const BASE = "http://localhost:3000/api/v1";
const req = (path: string, init: RequestInit & { token?: string } = {}) => {
  const headers = new Headers(init.headers);
  if (init.token) headers.set("authorization", `Bearer ${init.token}`);
  if (init.body) headers.set("content-type", "application/json");
  return new Request(BASE + path, { ...init, headers });
};
const params = <T>(p: T) => ({ params: Promise.resolve(p) });

let a: TestUser & { addressId?: string };
let b: TestUser & { addressId?: string };
let staff: TestUser;
let orderA: string;
let orderB: string;

beforeAll(async () => {
  [a, b, staff] = await Promise.all([makeUser(), makeUser(), makeUser({ role: "staff" })]);
  orderA = (await placeOrder(a, [["ortholine-hinged-knee-brace", 1]])).data.id;
  orderB = (await placeOrder(b, [["ortholine-wrist-splint", 1]])).data.id;
  const items = await orderItems(orderA);
  const [prov] = await sql<{ id: string }>("select id from public.providers where name = 'Delta Ortho Trading'");
  const sent = await staff.client.rpc("send_quote", {
    p_order_id: orderA,
    p_items: [{ orderItemId: items[0].id, isAvailable: true, unitPrice: 150000, providerId: prov.id, unitCost: 98765 }],
    p_delivery_fee: 10000,
    p_expires_in_hours: 48,
  });
  if (sent.error) throw sent.error;
  // The private data really exists, so the "not in the response" checks below mean something.
  const saved = await sql("select 1 from public.quote_costs qc join public.quote_items qi on qi.id = qc.quote_item_id join public.quotes q on q.id = qi.quote_id where q.order_id = $1 and qc.unit_cost = 98765 and qc.provider_id = $2", [orderA, prov.id]);
  if (saved.length !== 1) throw new Error("quote cost not saved");
});

describe("customer orders API", () => {
  it("requires sign-in", async () => {
    const res = await ordersRoute.GET(req("/orders"), params({}));
    expect(res.status).toBe(401);
    expect((await res.json()).error.code).toBe("UNAUTHENTICATED");
  });

  it("customer A gets 404 for customer B's order (acceptance 4)", async () => {
    const res = await orderRoute.GET(req(`/orders/${orderB}`, { token: a.token }), params({ id: orderB }));
    expect(res.status).toBe(404);
    expect((await res.json()).error.code).toBe("NOT_FOUND");
  });

  it("lists only the customer's own orders", async () => {
    const res = await ordersRoute.GET(req("/orders", { token: a.token }), params({}));
    const body = await res.json();
    expect(body.data.map((o: { id: string }) => o.id)).toEqual([orderA]);
  });

  it("never includes provider names or cost prices (acceptance 5)", async () => {
    const res = await orderRoute.GET(req(`/orders/${orderA}`, { token: a.token }), params({ id: orderA }));
    const text = await res.text();
    expect(res.status).toBe(200);
    expect(text).toContain("150000");
    expect(text).not.toMatch(/provider|cost|98765|Nile Medical|Delta Ortho/i);
  });

  it("requires an Idempotency-Key and returns the same order for a repeat (ORD-7)", async () => {
    const p = await productId("ortholine-wrist-splint");
    const body = JSON.stringify({ addressId: a.addressId, items: [{ productId: p.id, quantity: 1 }] });
    const missing = await ordersRoute.POST(req("/orders", { method: "POST", body, token: a.token }), params({}));
    expect(missing.status).toBe(400);
    const key = randomUUID();
    const first = await ordersRoute.POST(req("/orders", { method: "POST", body, token: a.token, headers: { "Idempotency-Key": key } }), params({}));
    const second = await ordersRoute.POST(req("/orders", { method: "POST", body, token: a.token, headers: { "Idempotency-Key": key } }), params({}));
    expect(first.status).toBe(201);
    expect(second.status).toBe(200);
    const [j1, j2] = [await first.json(), await second.json()];
    expect(j1.data.id).toBe(j2.data.id);
    expect(j1.data.estimate).toEqual({ min: p.price_min, max: p.price_max, currency: "EGP" });
  });

  it("validates input with field errors", async () => {
    const res = await ordersRoute.POST(
      req("/orders", { method: "POST", body: JSON.stringify({ addressId: "x", items: [] }), token: a.token, headers: { "Idempotency-Key": randomUUID() } }),
      params({}),
    );
    expect(res.status).toBe(400);
    const j = await res.json();
    expect(j.error.code).toBe("VALIDATION_ERROR");
    expect(Object.keys(j.error.fields)).toEqual(expect.arrayContaining(["addressId", "items"]));
  });

  it("customer B cannot accept customer A's quote", async () => {
    const res = await orderRoute.GET(req(`/orders/${orderA}`, { token: a.token }), params({ id: orderA }));
    const quoteId = (await res.json()).data.quote.id;
    const r = await acceptRoute.POST(req(`/quotes/${quoteId}/accept`, { method: "POST", token: b.token }), params({ id: quoteId }));
    expect(r.status).toBe(404);
    const ok = await acceptRoute.POST(req(`/quotes/${quoteId}/accept`, { method: "POST", token: a.token }), params({ id: quoteId }));
    expect(ok.status).toBe(200);
  });

  it("rejects a forged token", async () => {
    const res = await ordersRoute.GET(req("/orders", { token: a.token.slice(0, -4) + "AAAA" }), params({}));
    expect(res.status).toBe(401);
  });
});

describe("public catalogue API", () => {
  it("lists published products with filters and no private fields", async () => {
    const res = await productsRoute.GET(req("/products?category=supports&sort=price_asc&pageSize=48"), params({}));
    const j = await res.json();
    expect(j.data.total).toBeGreaterThan(0);
    const prices = j.data.items.map((i: { priceMin: number }) => i.priceMin);
    expect(prices).toEqual([...prices].sort((x, y) => x - y));
    expect(JSON.stringify(j)).not.toMatch(/provider|cost|draft/i);
  });
  it("caps pageSize at 48", async () => {
    const res = await productsRoute.GET(req("/products?pageSize=100"), params({}));
    expect(res.status).toBe(400);
  });
  it("hides drafts by slug", async () => {
    const res = await productRoute.GET(req("/products/kinetra-ems-pro-draft"), params({ slug: "kinetra-ems-pro-draft" }));
    expect(res.status).toBe(404);
  });
  it("suggests after two characters (SRC-2)", async () => {
    const one = await (await suggestionsRoute.GET(req("/search/suggestions?q=k"), params({}))).json();
    expect(one.data).toEqual([]);
    const two = await (await suggestionsRoute.GET(req("/search/suggestions?q=دعامه"), params({}))).json();
    expect(two.data.length).toBeGreaterThan(0);
  });
});

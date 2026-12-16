// M5: staff order handling and the admin-only screens, called with Bearer
// tokens. Covers the permission matrix (staff vs admin vs customer), the full
// fulfilment path, and that invalid status changes are rejected.
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { makeUser, orderItems, placeOrder, sql, type TestUser } from "../helpers";
import * as ordersRoute from "@/app/api/v1/admin/orders/route";
import * as orderRoute from "@/app/api/v1/admin/orders/[id]/route";
import * as quoteRoute from "@/app/api/v1/admin/orders/[id]/quote/route";
import * as statusRoute from "@/app/api/v1/admin/orders/[id]/status/route";
import * as cancelRoute from "@/app/api/v1/admin/orders/[id]/cancel/route";
import * as notesRoute from "@/app/api/v1/admin/orders/[id]/notes/route";
import * as paymentsRoute from "@/app/api/v1/admin/orders/[id]/payments/route";
import * as dashboardRoute from "@/app/api/v1/admin/dashboard/route";
import * as providersRoute from "@/app/api/v1/admin/providers/route";
import * as providerRoute from "@/app/api/v1/admin/providers/[id]/route";
import * as governoratesRoute from "@/app/api/v1/admin/governorates/route";
import * as governorateRoute from "@/app/api/v1/admin/governorates/[id]/route";
import * as usersRoute from "@/app/api/v1/admin/users/route";
import * as roleRoute from "@/app/api/v1/admin/users/[id]/role/route";
import * as settingsRoute from "@/app/api/v1/admin/settings/route";
import * as auditRoute from "@/app/api/v1/admin/audit-log/route";
import * as customerOrderRoute from "@/app/api/v1/orders/[id]/route";
import * as acceptRoute from "@/app/api/v1/quotes/[id]/accept/route";
import * as substitutesRoute from "@/app/api/v1/admin/substitutes/route";

const BASE = "http://localhost:3000/api/v1";
const req = (path: string, token?: string, method = "GET", json?: unknown) => {
  const headers = new Headers();
  if (token) headers.set("authorization", `Bearer ${token}`);
  if (json !== undefined) headers.set("content-type", "application/json");
  return new Request(BASE + path, { method, headers, body: json === undefined ? undefined : JSON.stringify(json) });
};
const none = { params: Promise.resolve({}) };
const p = (id: string | number) => ({ params: Promise.resolve({ id: String(id) }) });
const body = async (r: Response) => (await r.json()) as { data?: any; error?: { code: string; fields?: Record<string, string> } }; // eslint-disable-line @typescript-eslint/no-explicit-any

let admin: TestUser;
let staff: TestUser;
let staffNoMfa: TestUser;
let customer: TestUser & { addressId?: string };
let other: TestUser & { addressId?: string };
let providerId: string;
let savedSettings: { key: string; value: unknown }[];

beforeAll(async () => {
  [admin, staff, staffNoMfa, customer, other] = await Promise.all([
    makeUser({ role: "admin" }),
    makeUser({ role: "staff" }),
    makeUser({ role: "staff", mfa: false }),
    makeUser(),
    makeUser(),
  ]);
  [{ id: providerId }] = await sql<{ id: string }>("select id from providers where name = 'Delta Ortho Trading'");
  savedSettings = await sql("select key, value from settings");
});

afterAll(async () => {
  // Put store settings back exactly as they were.
  for (const s of savedSettings) await sql("update settings set value = $2 where key = $1", [s.key, JSON.stringify(s.value)]);
});

async function newOrder(u = customer) {
  const r = await placeOrder(u, [["ortholine-wrist-splint", 2], ["ortholine-soft-cervical-collar", 1]]);
  if (r.error) throw r.error;
  return r.data.id as string;
}

async function quote(orderId: string, token = staff.token, extra: Record<string, unknown> = {}) {
  const items = await orderItems(orderId);
  return quoteRoute.POST(
    req(`/admin/orders/${orderId}/quote`, token, "POST", {
      items: items.map((i, k) => ({ orderItemId: i.id, isAvailable: true, unitPrice: 50000 + k * 1000, providerId, unitCost: 41111 })),
      deliveryFee: 7500,
      expiresInHours: 48,
      ...extra,
    }),
    p(orderId),
  );
}

describe("who can reach staff order routes", () => {
  it("guests get 401, customers 403, staff without two-factor MFA_REQUIRED", async () => {
    const orderId = await newOrder();
    expect((await ordersRoute.GET(req("/admin/orders"), none)).status).toBe(401);
    for (const [u, code] of [[customer, "FORBIDDEN"], [staffNoMfa, "MFA_REQUIRED"]] as const) {
      const checks = [
        await ordersRoute.GET(req("/admin/orders", u.token), none),
        await orderRoute.GET(req(`/admin/orders/${orderId}`, u.token), p(orderId)),
        await dashboardRoute.GET(req("/admin/dashboard", u.token), none),
        await quote(orderId, u.token),
        await statusRoute.POST(req(`/admin/orders/${orderId}/status`, u.token, "POST", { status: "checking" }), p(orderId)),
        await notesRoute.POST(req(`/admin/orders/${orderId}/notes`, u.token, "POST", { note: "x" }), p(orderId)),
        await providersRoute.GET(req("/admin/providers", u.token), none),
      ];
      for (const r of checks) {
        expect(r.status).toBe(403);
        expect((await body(r)).error?.code).toBe(code);
      }
    }
    // Nothing changed.
    expect((await sql<{ status: string }>("select status from orders where id = $1", [orderId]))[0].status).toBe("requested");
  });

  it("staff see the waiting list oldest first, with search", async () => {
    const orderId = await newOrder();
    const r = await ordersRoute.GET(req("/admin/orders?tab=waiting&q=" + encodeURIComponent((await sql<{ number: string }>("select number from orders where id=$1", [orderId]))[0].number), staff.token), none);
    expect(r.status).toBe(200);
    const { data } = await body(r);
    expect(data.items.map((o: { id: string }) => o.id)).toEqual([orderId]);
    const all = await body(await ordersRoute.GET(req("/admin/orders?tab=waiting", staff.token), none));
    const times = all.data.items.map((o: { statusChangedAt: string }) => o.statusChangedAt);
    expect([...times].sort()).toEqual(times);
  });
});

describe("full order path through the staff API (M5 done-when)", () => {
  it("note → quote → customer accepts → preparing → shipped → delivered → cash", async () => {
    const orderId = await newOrder();
    expect((await notesRoute.POST(req(`/admin/orders/${orderId}/notes`, staff.token, "POST", { note: "Called Delta, in stock." }), p(orderId))).status).toBe(201);

    const sent = await quote(orderId);
    expect(sent.status).toBe(201);
    const q = (await body(sent)).data;
    // Totals come from the server: Σ quantity × unit price + delivery.
    const lines = await orderItems(orderId);
    expect(q.total).toBe(lines.reduce((sum, l, k) => sum + l.quantity * (50000 + k * 1000), 0) + 7500);

    // Staff see the private cost and provider; the customer does not.
    const detail = (await body(await orderRoute.GET(req(`/admin/orders/${orderId}`, staff.token), p(orderId)))).data;
    expect(detail.quotes[0].items[0]).toMatchObject({ providerName: "Delta Ortho Trading", unitCost: 41111 });
    expect(detail.notes[0].note).toBe("Called Delta, in stock.");
    const mine = await customerOrderRoute.GET(req(`/orders/${orderId}`, customer.token), p(orderId));
    const text = await mine.text();
    expect(text).not.toContain("41111");
    expect(text).not.toContain("Delta Ortho");
    expect(text).not.toContain("Called Delta");

    // Another customer cannot accept it; the owner can.
    expect((await acceptRoute.POST(req(`/quotes/${q.id}/accept`, other.token, "POST"), p(q.id))).status).toBe(404);
    expect((await acceptRoute.POST(req(`/quotes/${q.id}/accept`, customer.token, "POST"), p(q.id))).status).toBe(200);

    for (const s of ["preparing", "shipped", "delivered"]) {
      const r = await statusRoute.POST(req(`/admin/orders/${orderId}/status`, staff.token, "POST", { status: s }), p(orderId));
      expect(r.status, s).toBe(200);
    }
    const paid = await paymentsRoute.POST(req(`/admin/orders/${orderId}/payments`, staff.token, "POST", {}), p(orderId));
    expect(paid.status).toBe(201);
    // Paying twice is refused.
    expect((await paymentsRoute.POST(req(`/admin/orders/${orderId}/payments`, staff.token, "POST", {}), p(orderId))).status).toBe(409);

    const [row] = await sql<{ status: string; payment_status: string }>("select status, payment_status from orders where id = $1", [orderId]);
    expect(row).toEqual({ status: "delivered", payment_status: "paid" });
    const events = await sql<{ to_status: string }>("select to_status from order_events where order_id = $1 order by created_at, id", [orderId]);
    expect(events.map((e) => e.to_status)).toEqual(["requested", "checking", "quoted", "accepted", "preparing", "shipped", "delivered"]);
    const emails = await sql<{ type: string }>("select type from email_outbox where data->>'orderId' = $1 order by created_at, type", [orderId]);
    expect(emails.map((e) => e.type)).toEqual(
      expect.arrayContaining(["quote_sent", "quote_accepted_customer", "quote_accepted_staff", "order_shipped", "order_delivered"]),
    );
  });

  it("rejects every invalid status change", async () => {
    const orderId = await newOrder();
    const to = (s: string) => statusRoute.POST(req(`/admin/orders/${orderId}/status`, staff.token, "POST", { status: s }), p(orderId));
    // From "requested": only checking (and cancel) are allowed.
    for (const s of ["preparing", "shipped", "delivered", "unavailable"]) expect((await to(s)).status, `requested→${s}`).toBe(409);
    // Statuses with their own flow cannot be set directly.
    for (const s of ["quoted", "accepted", "cancelled", "declined", "expired"]) expect((await to(s)).status, `set ${s}`).toBe(400);
    expect((await to("checking")).status).toBe(200);
    for (const s of ["checking", "preparing", "shipped", "delivered"]) expect((await to(s)).status, `checking→${s}`).toBe(409);
    expect((await to("unavailable")).status).toBe(200);
    for (const s of ["checking", "preparing", "shipped", "delivered", "unavailable"]) expect((await to(s)).status, `unavailable→${s}`).toBe(409);
    // A closed order cannot be quoted.
    expect((await quote(orderId)).status).toBe(409);
  });

  it("quote validation: every item answered, prices positive, at least one available", async () => {
    const orderId = await newOrder();
    const items = await orderItems(orderId);
    const send = (payload: unknown) => quoteRoute.POST(req(`/admin/orders/${orderId}/quote`, staff.token, "POST", payload), p(orderId));
    const base = { deliveryFee: 0, expiresInHours: 24 };
    expect((await send({ ...base, items: [{ orderItemId: items[0].id, isAvailable: true, unitPrice: 1000 }] })).status).toBe(400); // one item missing
    expect((await send({ ...base, items: items.map((i) => ({ orderItemId: i.id, isAvailable: true, unitPrice: 0 })) })).status).toBe(400);
    expect((await send({ ...base, items: items.map((i) => ({ orderItemId: i.id, isAvailable: false })) })).status).toBe(400);
    expect((await send({ ...base, expiresInHours: 999, items: items.map((i) => ({ orderItemId: i.id, isAvailable: true, unitPrice: 1000 })) })).status).toBe(400);
    expect((await sql("select 1 from quotes where order_id = $1", [orderId])).length).toBe(0);
  });

  it("QUO-3: an unavailable item can be replaced by a published alternative; the customer sees it without costs", async () => {
    const orderId = await newOrder();
    const items = await orderItems(orderId);
    const found = (await body(await substitutesRoute.GET(req("/admin/substitutes?q=knee", staff.token), none))).data as { id: string; nameEn: string }[];
    expect(found.length).toBeGreaterThan(0);
    const alt = found[0];
    expect((await substitutesRoute.GET(req("/admin/substitutes?q=knee", customer.token), none)).status).toBe(403);

    const [draft] = await sql<{ id: string }>("insert into products (slug, name_ar, name_en, status) values ('draft-sub-' || floor(random()*1e9)::text, 'مسودة', 'Draft', 'draft') returning id");
    const send = (subId: string) =>
      quoteRoute.POST(
        req(`/admin/orders/${orderId}/quote`, staff.token, "POST", {
          deliveryFee: 5000,
          expiresInHours: 24,
          items: [
            { orderItemId: items[0].id, isAvailable: true, unitPrice: 40000 },
            { orderItemId: items[1].id, isAvailable: false },
            { orderItemId: items[1].id, isAvailable: true, unitPrice: 90000, substituteProductId: subId, quantity: 2, providerId, unitCost: 70000 },
          ],
        }),
        p(orderId),
      );
    expect((await send(draft.id)).status).toBe(400); // drafts cannot be offered
    await sql("delete from products where id = $1", [draft.id]);

    const sent = await send(alt.id);
    expect(sent.status).toBe(201);
    const [q] = await sql<{ id: string; subtotal: number; total: number }>("select id, subtotal, total from quotes where order_id = $1 and status = 'active'", [orderId]);
    expect(q.subtotal).toBe(40000 * items[0].quantity + 90000 * 2);
    expect(q.total).toBe(q.subtotal + 5000);

    const seen = await body(await customerOrderRoute.GET(req(`/orders/${orderId}`, customer.token), p(orderId)));
    const text = JSON.stringify(seen.data);
    expect(text).toContain(alt.nameEn);
    expect(text).not.toMatch(/unitCost|unit_cost|providerId|provider_id|Delta Ortho|70000/);
    expect((await acceptRoute.POST(req(`/quotes/${q.id}/accept`, customer.token, "POST"), p(q.id))).status).toBe(200);
  });

  it("requote replaces the active version; staff cancel only before a quote, admins after acceptance", async () => {
    const orderId = await newOrder();
    const v1 = (await body(await quote(orderId))).data;
    const v2 = (await body(await quote(orderId))).data;
    expect(v2.version).toBe(v1.version + 1);
    expect((await acceptRoute.POST(req(`/quotes/${v1.id}/accept`, customer.token, "POST"), p(v1.id))).status).toBe(409);
    expect((await acceptRoute.POST(req(`/quotes/${v2.id}/accept`, customer.token, "POST"), p(v2.id))).status).toBe(200);
    const cancel = (token: string) => cancelRoute.POST(req(`/admin/orders/${orderId}/cancel`, token, "POST", { reason: "Provider out of stock" }), p(orderId));
    expect((await cancel(staff.token)).status).toBe(409);
    expect((await cancel(admin.token)).status).toBe(200);
    const [row] = await sql<{ status: string; cancel_reason: string }>("select status, cancel_reason from orders where id = $1", [orderId]);
    expect(row).toEqual({ status: "cancelled", cancel_reason: "Provider out of stock" });

    const fresh = await newOrder();
    expect((await cancelRoute.POST(req(`/admin/orders/${fresh}/cancel`, staff.token, "POST", { reason: "Duplicate" }), p(fresh))).status).toBe(200);
    expect((await cancelRoute.POST(req(`/admin/orders/${fresh}/cancel`, staff.token, "POST", {}), p(fresh))).status).toBe(400);
  });
});

describe("admin-only screens (permission matrix)", () => {
  it("staff can read providers but not change them, fees, users, settings or the audit log", async () => {
    expect((await providersRoute.GET(req("/admin/providers", staff.token), none)).status).toBe(200);
    const forbidden = [
      await providersRoute.POST(req("/admin/providers", staff.token, "POST", { name: "Staff Co" }), none),
      await providerRoute.PATCH(req(`/admin/providers/${providerId}`, staff.token, "PATCH", { notes: "x" }), p(providerId)),
      await governoratesRoute.GET(req("/admin/governorates", staff.token), none),
      await governorateRoute.PATCH(req("/admin/governorates/1", staff.token, "PATCH", { deliveryFee: 1 }), p(1)),
      await usersRoute.GET(req("/admin/users", staff.token), none),
      await roleRoute.POST(req(`/admin/users/${staff.id}/role`, staff.token, "POST", { role: "admin" }), p(staff.id)),
      await settingsRoute.GET(req("/admin/settings", staff.token), none),
      await settingsRoute.PATCH(req("/admin/settings", staff.token, "PATCH", { quoteDefaultHours: 1 }), none),
      await auditRoute.GET(req("/admin/audit-log", staff.token), none),
    ];
    for (const r of forbidden) expect(r.status).toBe(403);
    expect((await sql<{ role: string }>("select role from profiles where id = $1", [staff.id]))[0].role).toBe("staff");
    // And the database itself refuses a direct write by staff (RLS), not just the API.
    const direct = await staff.client.from("governorates").update({ delivery_fee: 1 }).eq("id", 1).select("id");
    expect(direct.data ?? []).toEqual([]);
    const blocked = await staff.client.from("settings").update({ value: 1 }).eq("key", "quote_default_hours").select("key");
    expect(blocked.data ?? []).toEqual([]);
  });

  it("customers never see providers, costs, users or the audit log, even directly", async () => {
    for (const table of ["providers", "product_providers", "quote_costs", "audit_log", "order_notes"]) {
      const { data } = await customer.client.from(table).select("*").limit(5);
      expect(data ?? [], table).toEqual([]);
    }
    const { error } = await customer.client.rpc("admin_users", {});
    expect(error?.message).toBe("FORBIDDEN");
    const { error: e2 } = await customer.client.rpc("staff_orders", {});
    expect(e2?.message).toBe("FORBIDDEN");
  });

  it("admin manages providers, delivery fees and settings, and each change is audited", async () => {
    const created = await providersRoute.POST(req("/admin/providers", admin.token, "POST", { name: `Test Supplier ${Date.now()}`, phone: "0101 000 0000" }), none);
    expect(created.status).toBe(201);
    const pid = (await body(created)).data.id;
    expect((await providerRoute.PATCH(req(`/admin/providers/${pid}`, admin.token, "PATCH", { notes: "Delivers Sundays" }), p(pid))).status).toBe(200);
    expect((await providerRoute.PATCH(req(`/admin/providers/${pid}`, admin.token, "PATCH", { name: "" }), p(pid))).status).toBe(400);

    const [gov] = await sql<{ id: number; delivery_fee: number }>("select id, delivery_fee from governorates order by id limit 1");
    const fee = await governorateRoute.PATCH(req(`/admin/governorates/${gov.id}`, admin.token, "PATCH", { deliveryFee: gov.delivery_fee + 500 }), p(gov.id));
    expect(fee.status).toBe(200);
    expect((await governorateRoute.PATCH(req(`/admin/governorates/${gov.id}`, admin.token, "PATCH", { deliveryFee: -1 }), p(gov.id))).status).toBe(400);
    await sql("update governorates set delivery_fee = $2 where id = $1", [gov.id, gov.delivery_fee]);

    // Fixed outside the database: WhatsApp is env, two-factor is always on.
    expect((await settingsRoute.PATCH(req("/admin/settings", admin.token, "PATCH", { whatsappNumber: "201001234567" }), none)).status).toBe(400);
    expect((await settingsRoute.PATCH(req("/admin/settings", admin.token, "PATCH", { staffMfaRequired: false }), none)).status).toBe(400);
    expect((await settingsRoute.PATCH(req("/admin/settings", admin.token, "PATCH", { staffEmail: "not-an-email" }), none)).status).toBe(400);
    expect((await settingsRoute.PATCH(req("/admin/settings", admin.token, "PATCH", { quoteDefaultHours: 500 }), none)).status).toBe(400);
    const ok = await settingsRoute.PATCH(req("/admin/settings", admin.token, "PATCH", { quoteDefaultHours: 36 }), none);
    expect(ok.status).toBe(200);
    expect((await body(ok)).data.quoteDefaultHours).toBe(36);

    const audit = (await body(await auditRoute.GET(req("/admin/audit-log", admin.token), none))).data.items as { action: string; actor: string; entityId: string; after: Record<string, unknown> }[];
    const actions = audit.map((a) => `${a.action}:${a.entityId}`);
    expect(actions).toEqual(expect.arrayContaining([`provider.created:${pid}`, `provider.updated:${pid}`, `governorate.updated:${gov.id}`, "setting.updated:quote_default_hours"]));
    expect(audit.find((a) => a.action === "setting.updated")?.after?.value).toBe(36);
    expect(audit.find((a) => a.entityId === pid)?.actor).toBeTruthy();
  });

  it("admin changes roles; the last admin cannot be demoted", async () => {
    const target = await makeUser();
    const list = (await body(await usersRoute.GET(req(`/admin/users?q=${encodeURIComponent(target.email)}`, admin.token), none))).data;
    expect(list.items).toHaveLength(1);
    expect(list.items[0]).toMatchObject({ email: target.email, role: "customer", orderCount: 0 });
    expect((await roleRoute.POST(req(`/admin/users/${target.id}/role`, admin.token, "POST", { role: "staff" }), p(target.id))).status).toBe(200);
    expect((await sql<{ role: string }>("select role from profiles where id = $1", [target.id]))[0].role).toBe("staff");
    expect((await roleRoute.POST(req(`/admin/users/${target.id}/role`, admin.token, "POST", { role: "owner" }), p(target.id))).status).toBe(400);

    // Make this admin the only admin for a moment, then try to demote them.
    const others = await sql<{ id: string }>("select id from profiles where role = 'admin' and id <> $1", [admin.id]);
    await sql("update profiles set role = 'staff' where id = any($1::uuid[])", [others.map((o) => o.id)]);
    try {
      const r = await roleRoute.POST(req(`/admin/users/${admin.id}/role`, admin.token, "POST", { role: "customer" }), p(admin.id));
      expect(r.status).toBe(409);
      expect((await body(r)).error?.code).toBe("LAST_ADMIN");
    } finally {
      await sql("update profiles set role = 'admin' where id = any($1::uuid[])", [others.map((o) => o.id)]);
    }
  });
});

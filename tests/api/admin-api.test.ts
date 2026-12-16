// Admin product, upload, category and brand routes, called with Bearer tokens.
import { beforeAll, describe, expect, it } from "vitest";
import { anon, makeUser, sql, type TestUser } from "../helpers";
import * as productsRoute from "@/app/api/v1/admin/products/route";
import * as productRoute from "@/app/api/v1/admin/products/[id]/route";
import * as publishRoute from "@/app/api/v1/admin/products/[id]/publish/route";
import * as uploadsRoute from "@/app/api/v1/admin/uploads/route";
import * as categoriesRoute from "@/app/api/v1/admin/categories/route";
import * as categoryRoute from "@/app/api/v1/admin/categories/[id]/route";
import * as brandsRoute from "@/app/api/v1/admin/brands/route";

const BASE = "http://localhost:3000/api/v1/admin";
const req = (path: string, token?: string, method = "GET", json?: unknown) => {
  const headers = new Headers();
  if (token) headers.set("authorization", `Bearer ${token}`);
  if (json !== undefined) headers.set("content-type", "application/json");
  return new Request(BASE + path, { method, headers, body: json === undefined ? undefined : JSON.stringify(json) });
};
const none = { params: Promise.resolve({}) };
const id = (v: string) => ({ params: Promise.resolve({ id: v }) });
const stamp = Date.now().toString(36);

let admin: TestUser;
let adminNoMfa: TestUser;
let staff: TestUser;
let customer: TestUser;

beforeAll(async () => {
  [admin, adminNoMfa, staff, customer] = await Promise.all([
    makeUser({ role: "admin" }),
    makeUser({ role: "admin", mfa: false }),
    makeUser({ role: "staff" }),
    makeUser(),
  ]);
});

describe("access to admin product routes", () => {
  it("customer and staff get 403; admin without two-factor gets MFA_REQUIRED; guest 401", async () => {
    expect((await productsRoute.GET(req("/products"), none)).status).toBe(401);
    for (const u of [customer, staff]) {
      const r = await productsRoute.GET(req("/products", u.token), none);
      expect(r.status).toBe(403);
      expect((await r.json()).error.code).toBe("FORBIDDEN");
    }
    const r = await productsRoute.GET(req("/products", adminNoMfa.token), none);
    expect(r.status).toBe(403);
    expect((await r.json()).error.code).toBe("MFA_REQUIRED");
    const ok = await productsRoute.GET(req("/products?status=draft", admin.token), none);
    expect(ok.status).toBe(200);
    const body = await ok.json();
    expect(body.data.items.every((p: { status: string }) => p.status === "draft")).toBe(true);
  });

  it("creates a draft, then reports missing fields by editor field name when publishing (PRD-3)", async () => {
    const created = await productsRoute.POST(req("/products", admin.token, "POST", { nameEn: `Api draft ${stamp}` }), none);
    expect(created.status).toBe(201);
    const { data } = await created.json();
    const pub = await publishRoute.POST(req(`/products/${data.id}/publish`, admin.token, "POST"), id(data.id));
    expect(pub.status).toBe(409);
    const err = (await pub.json()).error;
    expect(err.code).toBe("PRODUCT_INCOMPLETE");
    expect(Object.keys(err.fields)).toEqual(expect.arrayContaining(["nameAr", "shortEn", "priceMin", "images", "categoryIds"]));
    const detail = await (await productRoute.GET(req(`/products/${data.id}`, admin.token), id(data.id))).json();
    expect(detail.data.missing).toContain("images");
  });

  it("validates price order before reaching the database", async () => {
    const r = await productsRoute.POST(req("/products", admin.token, "POST", { nameEn: "x", priceMin: 2000, priceMax: 1000 }), none);
    expect(r.status).toBe(400);
    expect((await r.json()).error.fields.priceMax).toBe("priceOrder");
  });

  it("signs uploads only for admins and only for allowed images up to 5 MB", async () => {
    expect((await uploadsRoute.POST(req("/uploads", staff.token, "POST", { contentType: "image/png", size: 1000 }), none)).status).toBe(403);
    const bad = await uploadsRoute.POST(req("/uploads", admin.token, "POST", { contentType: "image/gif", size: 1000 }), none);
    expect(bad.status).toBe(400);
    const big = await uploadsRoute.POST(req("/uploads", admin.token, "POST", { contentType: "image/png", size: 6 * 1024 * 1024 }), none);
    expect(big.status).toBe(400);
    const ok = await uploadsRoute.POST(req("/uploads", admin.token, "POST", { contentType: "image/webp", size: 1000 }), none);
    expect(ok.status).toBe(201);
    const { data } = await ok.json();
    expect(data.path).toMatch(/^products\/\d{4}\/\d{2}\/[0-9a-f-]{36}\.webp$/);
    expect(data.uploadUrl).toContain("/storage/v1/object/upload/sign/product-images/");
  });

  it("customers cannot write to storage directly", async () => {
    const { error } = await customer.client.storage.from("product-images").upload(`products/hack-${stamp}.png`, new Blob(["x"], { type: "image/png" }), { contentType: "image/png" });
    expect(error).not.toBeNull();
  });
});

describe("categories and brands (CAT-1)", () => {
  it("only admins can create; slug comes from the English name; duplicate slug is a field error", async () => {
    const body = { nameAr: "قسم اختبار", nameEn: `Test Cat ${stamp}` };
    expect((await categoriesRoute.POST(req("/categories", staff.token, "POST", body), none)).status).toBe(403);
    const r = await categoriesRoute.POST(req("/categories", admin.token, "POST", body), none);
    expect(r.status).toBe(201);
    const { data } = await r.json();
    expect(data.slug).toBe(`test-cat-${stamp}`);
    const dup = await categoriesRoute.POST(req("/categories", admin.token, "POST", { ...body, slug: data.slug }), none);
    expect(dup.status).toBe(400);
    expect((await dup.json()).error.fields.slug).toBe("taken");
    await sql("delete from public.categories where id = $1", [data.id]);
  });

  it("refuses a third level", async () => {
    const [{ id: sub }] = await sql<{ id: string }>("select id from public.categories where slug = 'knee-supports'");
    const r = await categoriesRoute.POST(req("/categories", admin.token, "POST", { nameAr: "مستوى ثالث", nameEn: "Third level", parentId: sub }), none);
    expect(r.status).toBe(400);
    expect((await r.json()).error.fields.parentId).toBe("twoLevels");
  });

  it("a hidden category disappears from the store and comes back", async () => {
    const [{ id: cat }] = await sql<{ id: string }>("select id from public.categories where slug = 'heat-cold'");
    try {
      const r = await categoryRoute.PATCH(req(`/categories/${cat}`, admin.token, "PATCH", { isActive: false }), id(cat));
      expect(r.status).toBe(200);
      const pub = await anon().from("categories").select("slug").eq("id", cat);
      expect(pub.data).toEqual([]);
    } finally {
      await sql("update public.categories set is_active = true where id = $1", [cat]);
    }
  });

  it("brands: create and list with product counts", async () => {
    const r = await brandsRoute.POST(req("/brands", admin.token, "POST", { name: `Brandix ${stamp}` }), none);
    expect(r.status).toBe(201);
    const { data } = await r.json();
    const list = await (await brandsRoute.GET(req("/brands", admin.token), none)).json();
    expect(list.data.find((b: { id: string }) => b.id === data.id)).toMatchObject({ productCount: 0 });
    const ortho = list.data.find((b: { slug: string }) => b.slug === "ortholine");
    expect(ortho.productCount).toBeGreaterThan(0);
    await sql("delete from public.brands where id = $1", [data.id]);
  });
});

describe("PATCH keeps fields that were not sent", () => {
  it("category: changing visibility does not reset its order or description", async () => {
    const [before] = await sql<{ id: string; sort_order: number; description_en: string }>("select id, sort_order, description_en from public.categories where slug = 'ultrasound'");
    try {
      await categoryRoute.PATCH(req(`/categories/${before.id}`, admin.token, "PATCH", { isActive: false }), id(before.id));
      const [after] = await sql<{ sort_order: number; description_en: string }>("select sort_order, description_en from public.categories where id = $1", [before.id]);
      expect(after).toEqual({ sort_order: before.sort_order, description_en: before.description_en });
    } finally {
      await sql("update public.categories set is_active = true where id = $1", [before.id]);
    }
  });

  it("product: a price-only PATCH keeps names, images and categories, and stays published", async () => {
    const [p] = await sql<{ id: string; name_en: string; price_max: number }>("select id, name_en, price_max from public.products where slug = 'ortholine-wrist-splint'");
    try {
      const r = await productRoute.PATCH(req(`/products/${p.id}`, admin.token, "PATCH", { priceMax: 45000 }), id(p.id));
      expect(r.status).toBe(200);
      expect((await r.json()).data.status).toBe("published");
      const [after] = await sql<{ name_en: string; price_max: number; n: number }>(
        "select name_en, price_max, (select count(*)::int from public.product_images where product_id = p.id) n from public.products p where id = $1",
        [p.id],
      );
      expect(after).toEqual({ name_en: p.name_en, price_max: 45000, n: 2 });
    } finally {
      await sql("update public.products set price_max = $2 where id = $1", [p.id, p.price_max]);
    }
  });
});

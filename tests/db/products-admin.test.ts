// PRD-1..7 and acceptance tests 6, 12 and 14 at the database level.
import { beforeAll, describe, expect, it } from "vitest";
import { anon, makeUser, placeOrder, sql, type TestUser } from "../helpers";

let admin: TestUser;
let staff: TestUser;
let customer: TestUser & { addressId?: string };
let catId: string;
let partId: string;
let brandId: string;

const complete = (over: Record<string, unknown> = {}) => ({
  nameAr: "جهاز اختبار",
  nameEn: "Test device",
  shortAr: "وصف قصير",
  shortEn: "Short text",
  descriptionAr: "وصف كامل",
  descriptionEn: "Full description",
  priceMin: 100000,
  priceMax: 150000,
  availability: "available",
  categoryIds: [catId],
  bodyPartIds: [partId],
  brandId,
  images: [{ path: "/samples/kinetra-duo-tens-ems.svg", altEn: "Front" }],
  specs: [{ labelAr: "الوزن", labelEn: "Weight", valueAr: "1 كجم", valueEn: "1 kg" }],
  ...over,
});

beforeAll(async () => {
  [admin, staff, customer] = await Promise.all([makeUser({ role: "admin" }), makeUser({ role: "staff" }), makeUser()]);
  [{ id: catId }] = await sql<{ id: string }>("select id from public.categories where slug = 'tens-ems'");
  [{ id: partId }] = await sql<{ id: string }>("select id from public.body_parts where slug = 'knee'");
  [{ id: brandId }] = await sql<{ id: string }>("select id from public.brands where slug = 'kinetra'");
});

const save = (u: TestUser, id: string | null, p: Record<string, unknown>) => u.client.rpc("admin_save_product", { p_id: id, p });

describe("saving products", () => {
  it("saves an incomplete product as a hidden draft (PRD-1, acceptance 14)", async () => {
    const { data, error } = await save(admin, null, { nameEn: "Half done" });
    expect(error).toBeNull();
    expect(data.status).toBe("draft");
    expect(data.slug).toMatch(/^half-done/);
    for (const c of [anon(), customer.client]) {
      const r = await c.from("products").select("id").eq("id", data.id);
      expect(r.data).toEqual([]);
    }
  });

  it("refuses to publish and names every missing field (CAT-6, PRD-3)", async () => {
    const { error } = await save(admin, null, { nameEn: "Missing bits", status: "published" });
    expect(error?.message).toBe("PRODUCT_INCOMPLETE");
    expect(error?.details?.split(",")).toEqual(
      expect.arrayContaining(["name_ar", "short_ar", "short_en", "description_ar", "description_en", "price_min", "price_max", "images", "categories"]),
    );
    // Nothing was written: the failed publish rolled back the whole save.
    expect(await sql("select 1 from public.products where name_en = 'Missing bits'")).toHaveLength(0);
  });

  it("publishes a complete product with children in one save, searchable in both languages", async () => {
    const { data, error } = await save(admin, null, complete({ nameEn: "Zephyr test stimulator", nameAr: "جهاز زفير للتحفيز", status: "published" }));
    expect(error).toBeNull();
    expect(data.status).toBe("published");
    const en = await anon().rpc("catalog_products", { p_q: "zephyr" });
    expect(en.data.items.map((i: { id: string }) => i.id)).toContain(data.id);
    const ar = await anon().rpc("catalog_products", { p_q: "زفير" });
    expect(ar.data.items.map((i: { id: string }) => i.id)).toContain(data.id);
  });

  it("rejects max below min with the field named", async () => {
    const { error } = await save(admin, null, complete({ priceMin: 200000, priceMax: 100000 }));
    expect(error?.message).toBe("VALIDATION_ERROR");
    expect(error?.details).toBe("price_max");
  });

  it("rejects image paths outside the bucket", async () => {
    const { error } = await save(admin, null, complete({ images: [{ path: "https://evil.example/x.png" }] }));
    expect(error?.message).toBe("VALIDATION_ERROR");
    expect(error?.details).toBe("images");
  });

  it("keeps a published product valid: replacing categories and images in one save works, removing all fails", async () => {
    const { data } = await save(admin, null, complete({ status: "published" }));
    const [{ id: other }] = await sql<{ id: string }>("select id from public.categories where slug = 'interferential'");
    const swap = await save(admin, data.id, complete({ categoryIds: [other], images: [{ path: "/samples/medora-if4-interferential.svg" }] }));
    expect(swap.error).toBeNull();
    const imgs = await sql<{ path: string }>("select path from public.product_images where product_id = $1", [data.id]);
    expect(imgs.map((i) => i.path)).toEqual(["/samples/medora-if4-interferential.svg"]);
    const empty = await save(admin, data.id, complete({ categoryIds: [], images: [] }));
    expect(empty.error?.message).toBe("PRODUCT_INCOMPLETE");
    // Unpublishing in the same save is allowed.
    const toDraft = await save(admin, data.id, complete({ categoryIds: [], images: [], status: "draft" }));
    expect(toDraft.error).toBeNull();
  });

  it("orders images by the list order (first is the main image)", async () => {
    const { data } = await save(admin, null, complete({ images: [{ path: "/samples/kinetra-sonohome-portable.svg" }, { path: "/samples/lumora-hil-12-laser.svg" }] }));
    await save(admin, data.id, complete({ images: [{ path: "/samples/lumora-hil-12-laser.svg" }, { path: "/samples/kinetra-sonohome-portable.svg" }] }));
    const rows = await sql<{ path: string }>("select path from public.product_images where product_id = $1 order by sort_order", [data.id]);
    expect(rows.map((r) => r.path)).toEqual(["/samples/lumora-hil-12-laser.svg", "/samples/kinetra-sonohome-portable.svg"]);
  });

  it("stores provider and cost privately (never visible to customers)", async () => {
    const [{ id: prov }] = await sql<{ id: string }>("select id from public.providers limit 1");
    const { data } = await save(admin, null, complete({ status: "published", providers: [{ providerId: prov, lastCost: 77777, isPreferred: true }] }));
    const rows = await sql("select last_cost from public.product_providers where product_id = $1", [data.id]);
    expect(rows).toEqual([{ last_cost: 77777 }]);
    const seen = await customer.client.from("product_providers").select("*").eq("product_id", data.id);
    expect(seen.data ?? []).toEqual([]);
    const pub = await anon().from("products").select("*").eq("id", data.id).single();
    expect(JSON.stringify(pub.data)).not.toContain("77777");
  });
});

describe("permissions (acceptance 6)", () => {
  it("staff and customers cannot create, edit, publish, archive or duplicate products", async () => {
    const [{ id }] = await sql<{ id: string }>("select id from public.products where slug = 'kinetra-duo-tens-ems'");
    for (const u of [staff, customer]) {
      expect((await save(u, null, complete())).error?.message).toBe("FORBIDDEN");
      expect((await save(u, id, complete())).error?.message).toBe("FORBIDDEN");
      expect((await u.client.rpc("admin_set_product_status", { p_id: id, p_action: "archive" })).error?.message).toBe("FORBIDDEN");
      expect((await u.client.rpc("admin_duplicate_product", { p_id: id })).error?.message).toBe("FORBIDDEN");
      const direct = await u.client.from("products").update({ price_min: 1 }).eq("id", id).select();
      expect(direct.data ?? []).toHaveLength(0);
    }
    const [{ price_min }] = await sql<{ price_min: number }>("select price_min from public.products where id = $1", [id]);
    expect(price_min).toBeGreaterThan(1);
  });

  it("an admin without two-factor sign-in cannot save", async () => {
    const noMfa = await makeUser({ role: "admin", mfa: false });
    expect((await save(noMfa, null, complete())).error?.message).toBe("FORBIDDEN");
  });
});

describe("duplicate, archive and restore", () => {
  it("duplicates as a draft copy with everything but the SKU (PRD-5)", async () => {
    const { data: orig } = await save(admin, null, complete({ status: "published", sku: `SKU-${Date.now()}` }));
    const { data, error } = await admin.client.rpc("admin_duplicate_product", { p_id: orig.id });
    expect(error).toBeNull();
    expect(data.status).toBe("draft");
    expect(data.slug).toMatch(/-copy(-\d+)?$/);
    const [copy] = await sql<{ name_en: string; sku: string | null; n_img: number; n_cat: number }>(
      `select name_en, sku,
        (select count(*)::int from public.product_images where product_id = p.id) n_img,
        (select count(*)::int from public.product_categories where product_id = p.id) n_cat
       from public.products p where id = $1`,
      [data.id],
    );
    expect(copy).toMatchObject({ name_en: "Test device (copy)", sku: null, n_img: 1, n_cat: 1 });
  });

  it("archives, hides and restores as a draft; old orders keep their data (PRD-6, CAT-7, acceptance 12)", async () => {
    const { data: p } = await save(admin, null, complete({ status: "published", nameEn: "Archive me" }));
    const [{ slug }] = await sql<{ slug: string }>("select slug from public.products where id = $1", [p.id]);
    const order = await placeOrder(customer, [[slug, 2]]);
    expect(order.error).toBeNull();
    expect((await admin.client.rpc("admin_set_product_status", { p_id: p.id, p_action: "archive" })).error).toBeNull();
    expect((await anon().from("products").select("id").eq("id", p.id)).data).toEqual([]);
    const items = await customer.client.from("order_items").select("name_en, quantity").eq("order_id", order.data.id);
    expect(items.data).toEqual([{ name_en: "Archive me", quantity: 2 }]);
    // Editing an archived product is refused until it is restored.
    expect((await save(admin, p.id, complete())).error?.message).toBe("INVALID_STATUS");
    const restored = await admin.client.rpc("admin_set_product_status", { p_id: p.id, p_action: "restore" });
    expect(restored.data.status).toBe("draft");
    expect((await admin.client.rpc("admin_set_product_status", { p_id: p.id, p_action: "restore" })).error?.message).toBe("INVALID_STATUS");
  });

  it("lists missing fields for the editor checklist", async () => {
    const { data } = await save(admin, null, { nameEn: "Checklist" });
    const { data: missing } = await admin.client.rpc("admin_product_missing", { p_id: data.id });
    expect(missing).toContain("images");
    expect(missing).not.toContain("name_en");
  });
});

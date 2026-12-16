import "server-only";
import { z } from "zod";
import type { OrderStatus } from "@/lib/orders/status";
import type { AuthContext } from "./auth";
import { ApiError, fromDbError } from "./errors";

/* ------------------------------------------------------------------ list */

export const ORDER_TABS = ["waiting", "quoted", "active", "closed", "all"] as const;
export type OrderTab = (typeof ORDER_TABS)[number];

export const staffOrderListSchema = z.object({
  tab: z.enum(ORDER_TABS).optional(),
  q: z.string().trim().max(100).optional(),
  page: z.coerce.number().int().min(1).max(1000).optional(),
});

export interface StaffOrderRow {
  id: string;
  number: string;
  status: OrderStatus;
  paymentStatus: string;
  customerName: string | null;
  customerPhone: string | null;
  governorate: string | null;
  governorateAr: string | null;
  itemCount: number;
  estimateMin: number;
  estimateMax: number;
  quoteTotal: number | null;
  quoteExpiresAt: string | null;
  createdAt: string;
  statusChangedAt: string;
}

export const STAFF_PAGE_SIZE = 25;

export async function listStaffOrders(ctx: AuthContext, input: z.infer<typeof staffOrderListSchema>) {
  const page = input.page ?? 1;
  const { data, error } = await ctx.supabase.rpc("staff_orders", {
    p_status: input.tab ?? "waiting",
    p_search: input.q || null,
    p_limit: STAFF_PAGE_SIZE,
    p_offset: (page - 1) * STAFF_PAGE_SIZE,
  });
  if (error) throw fromDbError(error);
  const rows = (data ?? []) as Record<string, unknown>[];
  const items: StaffOrderRow[] = rows.map((r) => ({
    id: r.id as string,
    number: r.number as string,
    status: r.status as OrderStatus,
    paymentStatus: r.payment_status as string,
    customerName: (r.customer_name as string) ?? null,
    customerPhone: (r.customer_phone as string) ?? null,
    governorate: (r.governorate as string) ?? null,
    governorateAr: (r.governorate_ar as string) ?? null,
    itemCount: Number(r.item_count),
    estimateMin: r.estimate_min as number,
    estimateMax: r.estimate_max as number,
    quoteTotal: (r.quote_total as number) ?? null,
    quoteExpiresAt: (r.quote_expires_at as string) ?? null,
    createdAt: r.created_at as string,
    statusChangedAt: r.status_changed_at as string,
  }));
  const total = rows.length ? Number(rows[0].total_count) : 0;
  return { items, total, page, pageSize: STAFF_PAGE_SIZE };
}

export async function getDashboard(ctx: AuthContext) {
  const { data, error } = await ctx.supabase.rpc("admin_dashboard");
  if (error) throw fromDbError(error);
  return data as { waitingForPrice: number; waitingOver24h: number; quotesExpiringSoon: number; acceptedOrders: number; newToday: number };
}

/* ---------------------------------------------------------------- detail */

export interface StaffQuoteItem {
  id: string;
  orderItemId: string | null;
  productId: string | null;
  nameAr: string;
  nameEn: string;
  quantity: number;
  unitPrice: number | null;
  estimateMin: number | null;
  estimateMax: number | null;
  isAvailable: boolean;
  isSubstitute: boolean;
  isAboveRange: boolean;
  providerId: string | null;
  providerName: string | null;
  unitCost: number | null;
}

export interface StaffQuote {
  id: string;
  version: number;
  status: "active" | "replaced" | "accepted" | "declined" | "expired";
  subtotal: number;
  deliveryFee: number;
  total: number;
  customerNote: string | null;
  expiresAt: string;
  decidedAt: string | null;
  createdAt: string;
  createdBy: string | null;
  items: StaffQuoteItem[];
}

export interface StaffOrderDetail {
  id: string;
  number: string;
  status: OrderStatus;
  paymentStatus: string;
  language: "ar" | "en";
  address: Record<string, string | number | null>;
  contact: { fullName?: string; phone?: string; email?: string };
  estimateMin: number;
  estimateMax: number;
  customerNote: string | null;
  cancelReason: string | null;
  createdAt: string;
  statusChangedAt: string;
  items: { id: string; productId: string | null; productSlug: string | null; nameAr: string; nameEn: string; imagePath: string | null; quantity: number; priceMin: number; priceMax: number }[];
  quotes: StaffQuote[];
  notes: { id: string; note: string; author: string | null; createdAt: string }[];
  payments: { id: string; method: string; amount: number; status: string; createdAt: string; recordedBy: string | null }[];
  events: { fromStatus: OrderStatus | null; toStatus: OrderStatus; actor: string | null; createdAt: string }[];
  /** Per product: providers with last cost, and recent quoted prices (QUO-2). */
  sourcing: Record<string, { providers: { id: string; name: string; lastCost: number | null; checkedAt: string | null; isPreferred: boolean }[]; history: { unitPrice: number; status: string; orderNumber: string; quotedAt: string }[] }>;
}

const ORDER_DETAIL_SELECT = `
  id, number, status, payment_status, language, address_snapshot, contact_snapshot, estimate_min, estimate_max,
  customer_note, cancel_reason, created_at, status_changed_at,
  items:order_items(id, product_id, product_slug, name_ar, name_en, image_path, quantity, price_min, price_max, sort_order),
  quotes(id, version, status, subtotal, delivery_fee, total, customer_note, expires_at, decided_at, created_at, created_by,
    items:quote_items(id, order_item_id, product_id, name_ar, name_en, quantity, unit_price, estimate_min, estimate_max,
      is_available, is_substitute, is_above_range, sort_order, cost:quote_costs(provider_id, unit_cost, provider:providers(name)))),
  notes:order_notes(id, note, author_id, created_at),
  payments(id, method, amount, status, created_at, recorded_by),
  events:order_events(from_status, to_status, actor_id, created_at)
`;

type Row = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

export async function getStaffOrder(ctx: AuthContext, id: string): Promise<StaffOrderDetail> {
  if (!z.string().uuid().safeParse(id).success) throw new ApiError("NOT_FOUND");
  const { data, error } = await ctx.supabase.from("orders").select(ORDER_DETAIL_SELECT).eq("id", id).maybeSingle();
  if (error) throw fromDbError(error);
  if (!data) throw new ApiError("NOT_FOUND");
  const o = data as Row;

  // Names for authors and actors (staff can read profiles).
  const people = new Set<string>();
  for (const uid of [...o.notes.map((n: Row) => n.author_id), ...o.payments.map((p: Row) => p.recorded_by), ...o.events.map((e: Row) => e.actor_id), ...o.quotes.map((q: Row) => q.created_by)]) {
    if (uid) people.add(uid);
  }
  const names = new Map<string, string>();
  if (people.size) {
    const { data: ps } = await ctx.supabase.from("profiles").select("id, full_name").in("id", [...people]);
    for (const p of ps ?? []) names.set(p.id, p.full_name ?? "—");
  }
  const who = (uid: string | null) => (uid ? names.get(uid) ?? null : null);

  const productIds = [...new Set((o.items as Row[]).map((i) => i.product_id).filter(Boolean))] as string[];
  const sourcing: StaffOrderDetail["sourcing"] = {};
  if (productIds.length) {
    const { data: pp, error: ppErr } = await ctx.supabase
      .from("product_providers")
      .select("product_id, provider_id, last_cost, checked_at, is_preferred, provider:providers(name)")
      .in("product_id", productIds);
    if (ppErr) throw fromDbError(ppErr);
    for (const pid of productIds) sourcing[pid] = { providers: [], history: [] };
    for (const r of (pp ?? []) as Row[]) {
      sourcing[r.product_id].providers.push({ id: r.provider_id, name: r.provider?.name ?? "—", lastCost: r.last_cost, checkedAt: r.checked_at, isPreferred: r.is_preferred });
    }
    for (const s of Object.values(sourcing)) s.providers.sort((a, b) => Number(b.isPreferred) - Number(a.isPreferred) || (a.lastCost ?? 1e12) - (b.lastCost ?? 1e12));
    const histories = await Promise.all(productIds.map((pid) => ctx.supabase.rpc("product_price_history", { p_product_id: pid })));
    histories.forEach((h, i) => {
      if (h.error) throw fromDbError(h.error);
      sourcing[productIds[i]].history = ((h.data ?? []) as Row[]).map((r) => ({ unitPrice: r.unit_price, status: r.quote_status, orderNumber: r.order_number, quotedAt: r.quoted_at }));
    });
  }

  const bySort = (a: Row, b: Row) => (a.sort_order ?? 0) - (b.sort_order ?? 0);
  return {
    id: o.id,
    number: o.number,
    status: o.status,
    paymentStatus: o.payment_status,
    language: o.language,
    address: o.address_snapshot ?? {},
    contact: o.contact_snapshot ?? {},
    estimateMin: o.estimate_min,
    estimateMax: o.estimate_max,
    customerNote: o.customer_note,
    cancelReason: o.cancel_reason,
    createdAt: o.created_at,
    statusChangedAt: o.status_changed_at,
    items: (o.items as Row[]).sort(bySort).map((i) => ({
      id: i.id,
      productId: i.product_id,
      productSlug: i.product_slug,
      nameAr: i.name_ar,
      nameEn: i.name_en,
      imagePath: i.image_path,
      quantity: i.quantity,
      priceMin: i.price_min,
      priceMax: i.price_max,
    })),
    quotes: (o.quotes as Row[])
      .sort((a, b) => b.version - a.version)
      .map((q) => ({
        id: q.id,
        version: q.version,
        status: q.status,
        subtotal: q.subtotal,
        deliveryFee: q.delivery_fee,
        total: q.total,
        customerNote: q.customer_note,
        expiresAt: q.expires_at,
        decidedAt: q.decided_at,
        createdAt: q.created_at,
        createdBy: who(q.created_by),
        items: (q.items as Row[]).sort(bySort).map((i) => {
          const cost = Array.isArray(i.cost) ? i.cost[0] : i.cost;
          return {
            id: i.id,
            orderItemId: i.order_item_id,
            productId: i.product_id,
            nameAr: i.name_ar,
            nameEn: i.name_en,
            quantity: i.quantity,
            unitPrice: i.unit_price,
            estimateMin: i.estimate_min,
            estimateMax: i.estimate_max,
            isAvailable: i.is_available,
            isSubstitute: i.is_substitute,
            isAboveRange: i.is_above_range,
            providerId: cost?.provider_id ?? null,
            providerName: cost?.provider?.name ?? null,
            unitCost: cost?.unit_cost ?? null,
          };
        }),
      })),
    notes: (o.notes as Row[])
      .sort((a, b) => b.created_at.localeCompare(a.created_at))
      .map((n) => ({ id: n.id, note: n.note, author: who(n.author_id), createdAt: n.created_at })),
    payments: (o.payments as Row[]).map((p) => ({ id: p.id, method: p.method, amount: p.amount, status: p.status, createdAt: p.created_at, recordedBy: who(p.recorded_by) })),
    events: (o.events as Row[])
      .sort((a, b) => a.created_at.localeCompare(b.created_at))
      .map((e) => ({ fromStatus: e.from_status, toStatus: e.to_status, actor: who(e.actor_id), createdAt: e.created_at })),
    sourcing,
  };
}

/* --------------------------------------------------------------- actions */

const money = z.number().int().min(0).max(100_000_000);

export const sendQuoteSchema = z
  .object({
    items: z
      .array(
        z
          .object({
            orderItemId: z.string().uuid(),
            isAvailable: z.boolean(),
            unitPrice: money.nullable().optional(),
            providerId: z.string().uuid().nullable().optional(),
            unitCost: money.nullable().optional(),
            substituteProductId: z.string().uuid().nullable().optional(),
            quantity: z.number().int().min(1).max(99).optional(),
          })
          .strict(),
      )
      .min(1)
      .max(100),
    deliveryFee: money,
    expiresInHours: z.number().int().min(1).max(336),
    customerNote: z.string().trim().max(1000).nullable().optional(),
  })
  .strict();

export async function sendQuote(ctx: AuthContext, orderId: string, input: z.infer<typeof sendQuoteSchema>) {
  const { data, error } = await ctx.supabase.rpc("send_quote", {
    p_order_id: orderId,
    p_items: input.items.map((i) => ({
      orderItemId: i.orderItemId,
      isAvailable: i.isAvailable,
      unitPrice: i.isAvailable ? i.unitPrice ?? null : null,
      providerId: i.providerId ?? null,
      unitCost: i.unitCost ?? null,
      ...(i.substituteProductId ? { substituteProductId: i.substituteProductId, quantity: i.quantity } : {}),
    })),
    p_delivery_fee: input.deliveryFee,
    p_expires_in_hours: input.expiresInHours,
    p_customer_note: input.customerNote ?? null,
  });
  if (error) throw fromDbError(error);
  return data as { id: string; version: number; total: number; expiresAt: string };
}

export const STAFF_STATUS_TARGETS = ["checking", "unavailable", "preparing", "shipped", "delivered"] as const;
export const setStatusSchema = z.object({ status: z.enum(STAFF_STATUS_TARGETS) }).strict();

async function rpc(ctx: AuthContext, fn: string, args: Record<string, unknown>) {
  const { data, error } = await ctx.supabase.rpc(fn, args);
  if (error) throw fromDbError(error);
  return data as Record<string, unknown>;
}

export const setOrderStatus = (ctx: AuthContext, id: string, status: (typeof STAFF_STATUS_TARGETS)[number]) =>
  rpc(ctx, "set_order_status", { p_order_id: id, p_status: status });

export const staffCancelSchema = z.object({ reason: z.string().trim().min(1).max(500) }).strict();
export const staffCancelOrder = (ctx: AuthContext, id: string, reason: string) => rpc(ctx, "cancel_order", { p_order_id: id, p_reason: reason });

export const noteSchema = z.object({ note: z.string().trim().min(1).max(2000) }).strict();
export const addOrderNote = (ctx: AuthContext, id: string, note: string) => rpc(ctx, "add_order_note", { p_order_id: id, p_note: note });

export const paymentSchema = z.object({ amount: money.optional() }).strict();
export const recordCashPayment = (ctx: AuthContext, id: string, amount?: number) =>
  rpc(ctx, "record_cash_payment", { p_order_id: id, p_amount: amount ?? null });

/** Published products for the substitute picker (QUO: offer an alternative). */
export async function searchSubstitutes(ctx: AuthContext, q: string) {
  const term = q.trim();
  if (term.length < 2) return [];
  const { data, error } = await ctx.supabase
    .from("products")
    .select("id, name_ar, name_en, price_min, price_max")
    .eq("status", "published")
    .or(`name_en.ilike.%${term.replace(/[%,()]/g, "")}%,name_ar.ilike.%${term.replace(/[%,()]/g, "")}%,model_number.ilike.%${term.replace(/[%,()]/g, "")}%`)
    .limit(8);
  if (error) throw fromDbError(error);
  return (data ?? []).map((p) => ({ id: p.id, nameAr: p.name_ar, nameEn: p.name_en, priceMin: p.price_min, priceMax: p.price_max }));
}

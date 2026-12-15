import "server-only";
import { z } from "zod";
import type { AuthContext } from "./auth";
import { ApiError, fromDbError } from "./errors";
import type { OrderView, QuoteView } from "@/lib/types";
import type { OrderStatus } from "@/lib/orders/status";

// Customer-facing selects. Provider and cost tables are never selected here,
// and RLS would refuse them for customers anyway.
const ORDER_SELECT = `id, number, status, payment_method, payment_status, address_snapshot, estimate_min, estimate_max,
  customer_note, cancel_reason, created_at, status_changed_at,
  items:order_items(id, product_id, product_slug, name_ar, name_en, image_path, quantity, price_min, price_max, sort_order),
  quotes(id, version, status, subtotal, delivery_fee, total, customer_note, expires_at, created_at,
    items:quote_items(id, order_item_id, product_id, name_ar, name_en, quantity, unit_price, estimate_min, estimate_max,
      is_available, is_substitute, is_above_range, sort_order)),
  events:order_events(from_status, to_status, created_at)`;

type Row = {
  id: string; number: string; status: OrderStatus; payment_method: string; payment_status: OrderView["paymentStatus"];
  address_snapshot: Record<string, string | number | null>; estimate_min: number; estimate_max: number;
  customer_note: string | null; cancel_reason: string | null; created_at: string; status_changed_at: string;
  items: { id: string; product_id: string | null; product_slug: string | null; name_ar: string; name_en: string; image_path: string | null; quantity: number; price_min: number; price_max: number; sort_order: number }[];
  quotes: {
    id: string; version: number; status: QuoteView["status"]; subtotal: number; delivery_fee: number; total: number;
    customer_note: string | null; expires_at: string; created_at: string;
    items: { id: string; order_item_id: string | null; product_id: string | null; name_ar: string; name_en: string; quantity: number; unit_price: number | null; estimate_min: number | null; estimate_max: number | null; is_available: boolean; is_substitute: boolean; is_above_range: boolean; sort_order: number }[];
  }[];
  events: { from_status: OrderStatus | null; to_status: OrderStatus; created_at: string }[];
};

function mapQuote(q: Row["quotes"][number]): QuoteView {
  return {
    id: q.id,
    version: q.version,
    status: q.status,
    subtotal: q.subtotal,
    deliveryFee: q.delivery_fee,
    total: q.total,
    customerNote: q.customer_note,
    expiresAt: q.expires_at,
    createdAt: q.created_at,
    items: [...q.items]
      .sort((a, b) => a.sort_order - b.sort_order)
      .map((i) => ({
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
      })),
  };
}

export function mapOrder(row: Row): OrderView {
  // The quote shown to the customer: the active one, else the latest decided one.
  const quotes = [...row.quotes].sort((a, b) => b.version - a.version);
  const shown = quotes.find((q) => q.status === "active") ?? quotes.find((q) => q.status !== "replaced") ?? null;
  return {
    id: row.id,
    number: row.number,
    status: row.status,
    paymentMethod: row.payment_method,
    paymentStatus: row.payment_status,
    addressSnapshot: row.address_snapshot,
    estimateMin: row.estimate_min,
    estimateMax: row.estimate_max,
    customerNote: row.customer_note,
    cancelReason: row.cancel_reason,
    createdAt: row.created_at,
    statusChangedAt: row.status_changed_at,
    items: [...row.items]
      .sort((a, b) => a.sort_order - b.sort_order)
      .map((i) => ({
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
    quote: shown ? mapQuote(shown) : null,
    events: [...row.events]
      .sort((a, b) => a.created_at.localeCompare(b.created_at))
      .map((e) => ({ fromStatus: e.from_status, toStatus: e.to_status, createdAt: e.created_at })),
  };
}

/** Own order only. Another customer's order is "not found" (no existence leak). */
export async function getOwnOrder(ctx: AuthContext, id: string): Promise<OrderView> {
  if (!z.string().uuid().safeParse(id).success) throw new ApiError("NOT_FOUND");
  const { data, error } = await ctx.supabase.from("orders").select(ORDER_SELECT).eq("id", id).eq("user_id", ctx.user.id).maybeSingle();
  if (error) throw fromDbError(error);
  if (!data) throw new ApiError("NOT_FOUND");
  return mapOrder(data as unknown as Row);
}

export async function listOwnOrders(ctx: AuthContext): Promise<OrderView[]> {
  const { data, error } = await ctx.supabase
    .from("orders")
    .select(ORDER_SELECT)
    .eq("user_id", ctx.user.id)
    .order("created_at", { ascending: false })
    .limit(100);
  if (error) throw fromDbError(error);
  return (data as unknown as Row[]).map(mapOrder);
}

export const createOrderSchema = z.object({
  addressId: z.string().uuid(),
  items: z
    .array(z.object({ productId: z.string().uuid(), quantity: z.number().int().min(1).max(99) }))
    .min(1)
    .max(50),
  customerNote: z.string().trim().max(1000).optional().nullable(),
});
export type CreateOrderInput = z.infer<typeof createOrderSchema>;

export const idempotencyKeySchema = z.string().trim().min(8).max(100);

export async function createOrder(ctx: AuthContext, input: CreateOrderInput, idempotencyKey: string) {
  const { data, error } = await ctx.supabase.rpc("create_order", {
    p_address_id: input.addressId,
    p_items: input.items,
    p_customer_note: input.customerNote ?? null,
    p_idempotency_key: idempotencyKey,
  });
  if (error) throw fromDbError(error);
  const r = data as { id: string; number: string; status: OrderStatus; estimateMin: number; estimateMax: number; created: boolean };
  return {
    created: r.created,
    order: { id: r.id, number: r.number, status: r.status, estimate: { min: r.estimateMin, max: r.estimateMax, currency: "EGP" as const } },
  };
}

async function rpc(ctx: AuthContext, fn: string, args: Record<string, unknown>) {
  const { data, error } = await ctx.supabase.rpc(fn, args);
  if (error) throw fromDbError(error);
  return data as Record<string, unknown>;
}

export const acceptQuote = (ctx: AuthContext, quoteId: string) => rpc(ctx, "accept_quote", { p_quote_id: quoteId });
export const declineQuote = (ctx: AuthContext, quoteId: string) => rpc(ctx, "decline_quote", { p_quote_id: quoteId });
export const requestRequote = (ctx: AuthContext, orderId: string) => rpc(ctx, "request_requote", { p_order_id: orderId });
export const cancelOrder = (ctx: AuthContext, orderId: string, reason?: string | null) =>
  rpc(ctx, "cancel_order", { p_order_id: orderId, p_reason: reason ?? null });

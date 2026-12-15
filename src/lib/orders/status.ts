export const ORDER_STATUSES = [
  "requested", "checking", "quoted", "accepted", "preparing", "shipped",
  "delivered", "unavailable", "declined", "expired", "cancelled",
] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

export type StatusTone = "info" | "warning" | "success" | "danger" | "neutral";

export const STATUS_TONE: Record<OrderStatus, StatusTone> = {
  requested: "info",
  preparing: "info",
  shipped: "info",
  checking: "warning",
  quoted: "warning",
  accepted: "success",
  delivered: "success",
  unavailable: "danger",
  declined: "neutral",
  expired: "neutral",
  cancelled: "neutral",
};

/** Section 4 state machine. Mirrors public.order_transition_allowed. */
export const TRANSITIONS: Record<OrderStatus, readonly OrderStatus[]> = {
  requested: ["checking", "cancelled"],
  checking: ["quoted", "unavailable", "cancelled"],
  quoted: ["accepted", "declined", "expired"],
  expired: ["checking"],
  accepted: ["preparing", "cancelled"],
  preparing: ["shipped", "cancelled"],
  shipped: ["delivered"],
  delivered: [],
  declined: [],
  unavailable: [],
  cancelled: [],
};

export function canTransition(from: OrderStatus, to: OrderStatus): boolean {
  return TRANSITIONS[from].includes(to);
}

/** Statuses staff move by hand from the order page. */
export const STAFF_MANUAL_STATUSES = ["checking", "unavailable", "preparing", "shipped", "delivered"] as const;

/** Customer-facing progress steps, used for the order timeline. */
export const PROGRESS_STEPS: OrderStatus[] = ["requested", "checking", "quoted", "accepted", "preparing", "shipped", "delivered"];

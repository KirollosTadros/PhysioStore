import type { OrderStatus } from "@/lib/orders/status";

export type Availability = "available" | "on_request" | "unavailable";

export interface ProductCardData {
  id: string;
  slug: string;
  nameAr: string;
  nameEn: string;
  shortAr: string;
  shortEn: string;
  priceMin: number;
  priceMax: number;
  availability: Availability;
  warrantyMonths: number | null;
  brand: { name: string; slug: string } | null;
  image: { path: string; altAr: string | null; altEn: string | null } | null;
}

export interface Spec {
  labelAr: string;
  labelEn: string;
  valueAr: string;
  valueEn: string;
}

export interface ProductDetail extends ProductCardData {
  sku: string | null;
  modelNumber: string | null;
  descriptionAr: string;
  descriptionEn: string;
  specs: Spec[];
  images: { id: string; path: string; altAr: string | null; altEn: string | null }[];
  categories: { id: string; slug: string; nameAr: string; nameEn: string; parentSlug: string | null }[];
  bodyParts: { slug: string; nameAr: string; nameEn: string }[];
}

export interface Category {
  id: string;
  slug: string;
  nameAr: string;
  nameEn: string;
  descriptionAr: string | null;
  descriptionEn: string | null;
  imagePath: string | null;
  sortOrder: number;
  children: Category[];
}

export interface NamedRef {
  id: string;
  slug: string;
  nameAr: string;
  nameEn: string;
}

export interface Governorate {
  id: number;
  slug: string;
  nameAr: string;
  nameEn: string;
  deliveryFee: number;
}

export interface QuoteItemView {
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
}

export interface QuoteView {
  id: string;
  version: number;
  status: "active" | "replaced" | "accepted" | "declined" | "expired";
  subtotal: number;
  deliveryFee: number;
  total: number;
  customerNote: string | null;
  expiresAt: string;
  createdAt: string;
  items: QuoteItemView[];
}

export interface OrderItemView {
  id: string;
  productId: string | null;
  productSlug: string | null;
  nameAr: string;
  nameEn: string;
  imagePath: string | null;
  quantity: number;
  priceMin: number;
  priceMax: number;
}

export interface OrderView {
  id: string;
  number: string;
  status: OrderStatus;
  paymentMethod: string;
  paymentStatus: "unpaid" | "pending" | "paid" | "failed" | "refunded";
  addressSnapshot: Record<string, string | number | null>;
  estimateMin: number;
  estimateMax: number;
  customerNote: string | null;
  cancelReason: string | null;
  createdAt: string;
  statusChangedAt: string;
  items: OrderItemView[];
  quote: QuoteView | null;
  events: { fromStatus: OrderStatus | null; toStatus: OrderStatus; createdAt: string }[];
}

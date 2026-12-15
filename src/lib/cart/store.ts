"use client";
import { useSyncExternalStore } from "react";

export interface CartLine {
  productId: string;
  slug: string;
  quantity: number;
}

const KEY = "physio.cart.v1";
const EVENT = "physio-cart-change";
const MAX_LINES = 50;
const MAX_QTY = 99;

let cachedRaw: string | null | undefined;
let cachedValue: CartLine[] = [];
const EMPTY: CartLine[] = [];

function read(): CartLine[] {
  if (typeof window === "undefined") return EMPTY;
  const raw = window.localStorage.getItem(KEY);
  if (raw === cachedRaw) return cachedValue;
  cachedRaw = raw;
  try {
    const parsed = raw ? (JSON.parse(raw) as CartLine[]) : [];
    cachedValue = Array.isArray(parsed)
      ? parsed.filter((l) => typeof l?.productId === "string" && Number.isInteger(l.quantity) && l.quantity > 0)
      : [];
  } catch {
    cachedValue = [];
  }
  return cachedValue;
}

function write(lines: CartLine[]) {
  window.localStorage.setItem(KEY, JSON.stringify(lines.slice(0, MAX_LINES)));
  window.dispatchEvent(new Event(EVENT));
}

function subscribe(callback: () => void) {
  const onStorage = (e: StorageEvent) => e.key === KEY && callback();
  window.addEventListener(EVENT, callback);
  window.addEventListener("storage", onStorage);
  return () => {
    window.removeEventListener(EVENT, callback);
    window.removeEventListener("storage", onStorage);
  };
}

export function useCart(): CartLine[] {
  return useSyncExternalStore(subscribe, read, () => EMPTY);
}

export function useCartCount(): number {
  return useCart().reduce((n, l) => n + l.quantity, 0);
}

export const cart = {
  add(productId: string, slug: string, quantity = 1) {
    const lines = [...read()];
    const existing = lines.find((l) => l.productId === productId);
    if (existing) existing.quantity = Math.min(MAX_QTY, existing.quantity + quantity);
    else lines.push({ productId, slug, quantity: Math.min(MAX_QTY, Math.max(1, quantity)) });
    write(lines.map((l) => ({ ...l })));
  },
  setQuantity(productId: string, quantity: number) {
    const q = Math.min(MAX_QTY, Math.max(1, Math.round(quantity)));
    write(read().map((l) => (l.productId === productId ? { ...l, quantity: q } : l)));
  },
  remove(productId: string) {
    write(read().filter((l) => l.productId !== productId));
  },
  clear() {
    write([]);
  },
};

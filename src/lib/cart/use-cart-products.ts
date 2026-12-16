"use client";
import { useEffect, useMemo, useState } from "react";
import type { ProductCardData } from "@/lib/types";
import { useCart, type CartLine } from "./store";

export interface ResolvedLine {
  line: CartLine;
  /** null: no longer published (archived or removed). */
  product: ProductCardData | null;
}

/**
 * Cart lines with current product data from the server. The browser keeps only
 * ids and quantities; prices always come from the catalogue (ORD-5).
 */
export function useCartProducts() {
  const lines = useCart();
  const ids = useMemo(() => lines.map((l) => l.productId).sort().join(","), [lines]);
  const [state, setState] = useState<{ ids: string; products: Map<string, ProductCardData> | null; error: boolean }>({ ids: "", products: null, error: false });

  useEffect(() => {
    if (!ids) return;
    let alive = true;
    fetch(`/api/v1/products?ids=${ids}`)
      .then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
      .then((body) => {
        if (alive) setState({ ids, products: new Map((body.data.items as ProductCardData[]).map((p) => [p.id, p])), error: false });
      })
      .catch(() => alive && setState({ ids, products: null, error: true }));
    return () => {
      alive = false;
    };
  }, [ids]);

  const loading = !!ids && state.ids !== ids && !state.error;
  const resolved: ResolvedLine[] = state.products ? lines.map((line) => ({ line, product: state.products!.get(line.productId) ?? null })) : [];
  const available = resolved.filter((r) => r.product && r.product.availability !== "unavailable");
  const blocked = resolved.filter((r) => !r.product || r.product.availability === "unavailable");
  const estimate = available.reduce(
    (acc, r) => ({ min: acc.min + r.product!.priceMin * r.line.quantity, max: acc.max + r.product!.priceMax * r.line.quantity }),
    { min: 0, max: 0 },
  );
  return { lines, resolved, available, blocked, estimate, loading: loading || (!!ids && !state.products && !state.error), error: state.error, empty: lines.length === 0 };
}

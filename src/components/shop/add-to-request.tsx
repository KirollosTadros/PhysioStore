"use client";
import { useState } from "react";
import { Check, Plus } from "lucide-react";
import { useTranslations } from "@/i18n/translate";
import { cart } from "@/lib/cart/store";
import { Link } from "@/i18n/navigation";
import { buttonClasses } from "@/components/ui/button";
import { QuantityStepper } from "./quantity-stepper";
import { cn } from "@/lib/utils";

/** Compact button used on product cards. */
export function AddToRequestButton({
  productId,
  slug,
  disabled,
  className,
  quiet = false,
}: {
  productId: string;
  slug: string;
  disabled?: boolean;
  className?: string;
  /** Outlined style for product grids, where many buttons sit side by side. */
  quiet?: boolean;
}) {
  const t = useTranslations("product");
  const [added, setAdded] = useState(false);
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={() => {
        cart.add(productId, slug, 1);
        setAdded(true);
        window.setTimeout(() => setAdded(false), 1800);
      }}
      className={buttonClasses(added || quiet ? "secondary" : "primary", "md", cn("w-full", quiet && !added && "border-primary/35 text-primary hover:bg-primary hover:text-white", className))}
      aria-live="polite"
    >
      {added ? <Check className="h-4 w-4" aria-hidden="true" /> : <Plus className="h-4 w-4" aria-hidden="true" />}
      <span>{added ? t("added") : t("addToRequest")}</span>
    </button>
  );
}

/** Quantity + add, used on the product page; also renders the sticky mobile bar. */
export function ProductPurchasePanel({
  productId,
  slug,
  disabled,
  priceLabel,
}: {
  productId: string;
  slug: string;
  disabled?: boolean;
  priceLabel: string;
}) {
  const t = useTranslations("product");
  const [qty, setQty] = useState(1);
  const [added, setAdded] = useState(false);
  const add = () => {
    cart.add(productId, slug, qty);
    setAdded(true);
  };
  return (
    <>
      <div className="flex flex-wrap items-center gap-4">
        <span className="text-[15px] font-semibold text-muted" id="qty-label">
          {t("quantity")}
        </span>
        <QuantityStepper value={qty} onChange={setQty} />
      </div>
      <div className="mt-5 hidden gap-3 md:flex">
        <button type="button" onClick={add} disabled={disabled} className={buttonClasses("primary", "lg", "flex-1")}>
          <Plus className="h-5 w-5" aria-hidden="true" />
          {t("addToRequest")}
        </button>
      </div>
      <div role="status" aria-live="polite" className="min-h-0">
        {added && (
          <p className="mt-3 flex items-center gap-2 rounded-[8px] bg-success-bg px-3 py-2 text-[14px] font-semibold text-success-fg">
            <Check className="h-4 w-4" aria-hidden="true" />
            {t("added")}
            <Link href="/cart" className="ms-auto underline underline-offset-4">
              {t("viewRequest")}
            </Link>
          </p>
        )}
      </div>
      {/* Sticky bar on phones: stays visible (section 11) */}
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-surface/95 px-4 py-3 backdrop-blur md:hidden">
        <div className="mx-auto flex max-w-[600px] items-center gap-3">
          <p className="min-w-0 flex-1 text-[14px] font-semibold leading-tight text-ink">{priceLabel}</p>
          <button type="button" onClick={add} disabled={disabled} className={buttonClasses("primary", "md", "shrink-0 px-4")}>
            <Plus className="h-4 w-4" aria-hidden="true" />
            {t("addToRequest")}
          </button>
        </div>
      </div>
    </>
  );
}

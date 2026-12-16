import Image from "next/image";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { imageUrl } from "@/lib/images";
import type { ProductCardData } from "@/lib/types";
import { PriceRange } from "./price";
import { AddToRequestButton } from "./add-to-request";

export function ProductCard({ product, locale, priority = false }: { product: ProductCardData; locale: Locale; priority?: boolean }) {
  const name = locale === "ar" ? product.nameAr : product.nameEn;
  const alt = (locale === "ar" ? product.image?.altAr : product.image?.altEn) || name;
  return (
    <article className="group relative flex w-full flex-col overflow-hidden rounded-[14px] border border-border bg-surface transition-[border-color,box-shadow] duration-200 hover:border-primary/40 hover:shadow-[0_10px_30px_-18px_rgb(15_118_110/0.45)]">
      <Link href={`/products/${product.slug}`} className="block focus-visible:outline-offset-[-3px]" aria-label={name} tabIndex={-1}>
        <div className="relative aspect-square overflow-hidden bg-[#F3F6FA]">
          <Image
            src={imageUrl(product.image?.path)}
            alt={alt}
            fill
            sizes="(min-width: 1024px) 280px, (min-width: 768px) 33vw, 50vw"
            className="object-cover transition-transform duration-200 group-hover:scale-[1.03]"
            loading={priority ? "eager" : undefined}
            unoptimized={product.image?.path?.endsWith(".svg")}
          />
        </div>
      </Link>
      <div className="flex flex-1 flex-col gap-1.5 p-3 md:p-4">
        {product.brand && <p className="text-[13px] font-medium text-muted">{product.brand.name}</p>}
        <h3 className="text-card-title line-clamp-2 min-h-[2.8em] text-ink">
          <Link href={`/products/${product.slug}`} className="after:absolute after:inset-0 after:content-[''] hover:text-primary">
            {name}
          </Link>
        </h3>
        <PriceRange min={product.priceMin} max={product.priceMax} locale={locale} className="text-[13.5px] text-primary-deep sm:text-[15px] md:text-[16px]" />
        <div className="relative z-10 mt-auto pt-2">
          <AddToRequestButton quiet productId={product.id} slug={product.slug} disabled={product.availability === "unavailable"} />
        </div>
      </div>
    </article>
  );
}

import type { Metadata } from "next";
import { setRequestLocale } from "next-intl/server";
import { getTranslations } from "@/i18n/translate-server";
import { CartView } from "@/components/cart/cart-view";
import { getSessionContext } from "@/lib/server/auth";

export async function generateMetadata({ params }: PageProps<"/[locale]/cart">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "cart" });
  return { title: t("title"), robots: { index: false } };
}

export default async function CartPage({ params }: PageProps<"/[locale]/cart">) {
  const { locale } = await params;
  setRequestLocale(locale);
  const [t, session] = await Promise.all([getTranslations("cart"), getSessionContext()]);
  return (
    <div className="container-page pb-40 pt-6 md:pt-10 lg:pb-16">
      <h1 className="text-page-heading text-ink">{t("title")}</h1>
      <p className="mt-2 text-muted">{t("priceNote")}</p>
      <div className="mt-6 md:mt-8">
        <CartView signedIn={!!session} />
      </div>
    </div>
  );
}

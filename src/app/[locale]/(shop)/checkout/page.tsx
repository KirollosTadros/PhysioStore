import { redirect } from "next/navigation";
import { setRequestLocale } from "next-intl/server";
import { getTranslations } from "@/i18n/translate-server";
import type { Locale } from "@/i18n/routing";
import { getSessionContext } from "@/lib/server/auth";
import { getMe, listAddresses } from "@/lib/server/account";
import { getGovernorates } from "@/lib/server/catalog";
import { CheckoutForm } from "@/components/checkout/checkout-form";

export const metadata = { robots: { index: false } };

export default async function CheckoutPage({ params }: PageProps<"/[locale]/checkout">) {
  const { locale: l } = await params;
  const locale = l as Locale;
  setRequestLocale(locale);
  const here = `/${locale}/checkout`;
  const ctx = await getSessionContext();
  if (!ctx) redirect(`/${locale}/sign-in?next=${encodeURIComponent(here)}`);
  const me = await getMe(ctx);
  // ACC-2: name, phone and verified email are needed before the first request.
  // An address can also be added right here, so it does not block checkout.
  if (me.missing.some((m) => m !== "address")) redirect(`/${locale}/account/complete-profile?next=${encodeURIComponent(here)}`);
  const [t, addresses, governorates] = await Promise.all([getTranslations("checkout"), listAddresses(ctx), getGovernorates()]);
  return (
    <div className="container-page py-6 md:py-10">
      <h1 className="text-[28px] font-bold leading-tight text-ink md:text-[34px]">{t("title")}</h1>
      <p className="mt-2 max-w-2xl text-[16px] leading-relaxed text-muted">{t("lead")}</p>
      <div className="mt-6 md:mt-8">
        <CheckoutForm addresses={addresses} governorates={governorates} />
      </div>
    </div>
  );
}

import { redirect } from "next/navigation";
import { setRequestLocale } from "next-intl/server";
import { getTranslations } from "@/i18n/translate-server";
import type { Locale } from "@/i18n/routing";
import { getSessionContext } from "@/lib/server/auth";
import { listAddresses } from "@/lib/server/account";
import { getGovernorates } from "@/lib/server/catalog";
import { AddressBook } from "@/components/account/address-book";

export const metadata = { robots: { index: false } };

export default async function AddressesPage({ params }: PageProps<"/[locale]/account/addresses">) {
  const { locale: l } = await params;
  const locale = l as Locale;
  setRequestLocale(locale);
  const ctx = await getSessionContext();
  if (!ctx) redirect(`/${locale}/sign-in`);
  const [t, addresses, governorates] = await Promise.all([getTranslations("addresses"), listAddresses(ctx), getGovernorates()]);
  return (
    <div className="container-page max-w-4xl py-6 md:py-10">
      <h1 className="text-[28px] font-bold leading-tight text-ink md:text-[34px]">{t("title")}</h1>
      <div className="mt-6">
        <AddressBook addresses={addresses} governorates={governorates} />
      </div>
    </div>
  );
}

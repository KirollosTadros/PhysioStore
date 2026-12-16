import { getLocale } from "next-intl/server";
import { getTranslations } from "@/i18n/translate-server";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { Logo } from "@/components/ui/logo";
import { getCategoryTree } from "@/lib/server/catalog";
import { whatsappHref, WhatsAppIcon } from "@/components/shop/whatsapp";

export async function SiteFooter() {
  const locale = (await getLocale()) as Locale;
  const t = await getTranslations("footer");
  const tc = await getTranslations("common");
  const categories = await getCategoryTree();
  const linkCls = "inline-flex min-h-10 items-center text-white/80 transition-colors hover:text-white";
  return (
    <footer className="mt-auto bg-primary-deep text-white">
      <div className="container-page grid gap-10 py-14 md:grid-cols-[1.4fr_1fr_1fr_1fr]">
        <div className="max-w-sm">
          <Logo name="PhysioStore" inverted />
          <p className="mt-4 text-[15px] text-white/80">{t("blurb")}</p>
          <a
            href={whatsappHref()}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-6 inline-flex min-h-11 items-center gap-2 whitespace-nowrap rounded-[8px] bg-white px-4 font-semibold text-primary-deep transition-colors hover:bg-primary-tint"
          >
            <WhatsAppIcon /> {tc("whatsapp")}
          </a>
        </div>
        <nav aria-label={t("shop")}>
          <h2 className="text-[14px] font-semibold text-white/75">{t("shop")}</h2>
          <ul className="mt-3 space-y-0.5 text-[15px]">
            <li><Link className={linkCls} href="/products">{tc("allProducts")}</Link></li>
            {categories.slice(0, 5).map((c) => (
              <li key={c.id}><Link className={linkCls} href={`/categories/${c.slug}`}>{locale === "ar" ? c.nameAr : c.nameEn}</Link></li>
            ))}
          </ul>
        </nav>
        <nav aria-label={t("help")}>
          <h2 className="text-[14px] font-semibold text-white/75">{t("help")}</h2>
          <ul className="mt-3 space-y-0.5 text-[15px]">
            <li><Link className={linkCls} href="/how-ordering-works">{t("howOrdering")}</Link></li>
            <li><Link className={linkCls} href="/delivery">{t("delivery")}</Link></li>
            <li><Link className={linkCls} href="/returns">{t("returns")}</Link></li>
            <li><Link className={linkCls} href="/faq">{t("faq")}</Link></li>
          </ul>
        </nav>
        <nav aria-label={t("company")}>
          <h2 className="text-[14px] font-semibold text-white/75">{t("company")}</h2>
          <ul className="mt-3 space-y-0.5 text-[15px]">
            <li><Link className={linkCls} href="/about">{t("about")}</Link></li>
            <li><Link className={linkCls} href="/contact">{t("contact")}</Link></li>
            <li><Link className={linkCls} href="/privacy">{t("privacy")}</Link></li>
            <li><Link className={linkCls} href="/terms">{t("terms")}</Link></li>
          </ul>
        </nav>
      </div>
      <div className="border-t border-white/15">
        <p className="container-page py-5 text-[14px] text-white/80">{t("rights", { year: new Date().getFullYear() })}</p>
      </div>
    </footer>
  );
}

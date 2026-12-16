import { getTranslations } from "@/i18n/translate-server";
import { BadgeCheck, ClipboardList, Truck } from "lucide-react";

export async function AuthShell({ title, lead, children }: { title: string; lead?: string; children: React.ReactNode }) {
  const t = await getTranslations("home");
  return (
    <div className="container-page grid gap-10 py-10 md:py-16 lg:grid-cols-[minmax(0,460px)_1fr] lg:gap-20">
      <div className="mx-auto w-full max-w-[460px] lg:mx-0">
        <h1 className="text-[28px] font-semibold leading-tight text-ink md:text-[34px]">{title}</h1>
        {lead && <p className="mt-2 text-muted">{lead}</p>}
        <div className="mt-8">{children}</div>
      </div>
      <aside className="hidden self-start rounded-[14px] bg-primary-deep p-10 text-white lg:block">
        <p className="text-[22px] font-semibold leading-snug">{t("howTitle")}</p>
        <ol className="mt-8 space-y-7">
          {[
            { icon: ClipboardList, title: t("step1Title"), body: t("step1Body") },
            { icon: BadgeCheck, title: t("step2Title"), body: t("step2Body") },
            { icon: Truck, title: t("step3Title"), body: t("step3Body") },
          ].map(({ icon: Icon, title: st, body }) => (
            <li key={st} className="flex gap-4">
              <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-white/10">
                <Icon className="h-5 w-5" aria-hidden="true" />
              </span>
              <span>
                <span className="block font-semibold">{st}</span>
                <span className="mt-1 block text-[15px] text-white/85">{body}</span>
              </span>
            </li>
          ))}
        </ol>
      </aside>
    </div>
  );
}

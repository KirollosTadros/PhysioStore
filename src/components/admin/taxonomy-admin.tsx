"use client";
import { useState } from "react";
import { CheckCircle2, EyeOff, Pencil, Plus } from "lucide-react";
import { useLocale } from "next-intl";
import { useTranslations } from "@/i18n/translate";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { EntityFormDialog, type FieldDef } from "./entity-form-dialog";
import type { AdminBrand, AdminCategory } from "@/lib/server/admin-taxonomy";

export function Saved({ text }: { text: string | null }) {
  return (
    <div aria-live="polite">
      {text && (
        <p className="mb-5 flex items-center gap-2 rounded-[10px] bg-success-bg px-4 py-3 text-[15px] font-medium text-success-fg">
          <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
          {text}
        </p>
      )}
    </div>
  );
}

export function CategoryAdmin({ categories }: { categories: AdminCategory[] }) {
  const t = useTranslations("admin.categories");
  const ar = useLocale() === "ar";
  const [saved, setSaved] = useState<string | null>(null);
  const tops = categories.filter((c) => !c.parentId);
  const name = (c: AdminCategory) => (ar ? c.nameAr : c.nameEn);

  const fields = (selfId?: string, hasChildren = false): FieldDef[] => [
    { name: "nameAr", label: t("nameAr"), kind: "text", dir: "rtl", required: true, maxLength: 120 },
    { name: "nameEn", label: t("nameEn"), kind: "text", dir: "ltr", required: true, maxLength: 120 },
    {
      name: "parentId",
      label: t("parent"),
      kind: "select",
      options: [{ value: "", label: t("noParent") }, ...(hasChildren ? [] : tops.filter((c) => c.id !== selfId).map((c) => ({ value: c.id, label: name(c) })))],
    },
    { name: "slug", label: t("slug"), kind: "text", dir: "ltr", hint: t("slugHint"), maxLength: 80 },
    { name: "sortOrder", label: t("sortOrder"), kind: "number", hint: t("sortHint") },
    { name: "descriptionAr", label: t("descriptionAr"), kind: "textarea", dir: "rtl", maxLength: 600 },
    { name: "descriptionEn", label: t("descriptionEn"), kind: "textarea", dir: "ltr", maxLength: 600 },
    { name: "isActive", label: t("isActive"), kind: "checkbox" },
  ];
  const blank = (parentId: string | null) => ({ nameAr: "", nameEn: "", parentId: parentId ?? "", slug: "", sortOrder: 0, descriptionAr: "", descriptionEn: "", isActive: true });
  const valuesOf = (c: AdminCategory) => ({
    nameAr: c.nameAr, nameEn: c.nameEn, parentId: c.parentId ?? "", slug: c.slug, sortOrder: c.sortOrder,
    descriptionAr: c.descriptionAr ?? "", descriptionEn: c.descriptionEn ?? "", isActive: c.isActive,
  });

  const row = (c: AdminCategory, child: boolean) => {
    const hasChildren = categories.some((x) => x.parentId === c.id);
    return (
      <div className={`flex flex-wrap items-center gap-x-4 gap-y-1 px-4 py-3 ${child ? "ps-10 md:ps-12" : ""}`}>
        <div className="min-w-0 flex-1">
          <p className={child ? "font-medium" : "text-[16px] font-semibold"}>
            {name(c)} <span className="text-[14px] font-normal text-muted" dir={ar ? "ltr" : "rtl"}>· {ar ? c.nameEn : c.nameAr}</span>
          </p>
          <p className="text-[13px] text-muted" dir="ltr">
            /{c.slug}
          </p>
        </div>
        <span className="text-[14px] text-muted">{t("products", { count: c.productCount })}</span>
        {!c.isActive && (
          <Badge tone="neutral">
            <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
            {t("hidden")}
          </Badge>
        )}
        <EntityFormDialog
          title={t("editTitle")}
          fields={fields(c.id, hasChildren)}
          initial={valuesOf(c)}
          endpoint={`/api/v1/admin/categories/${c.id}`}
          method="PATCH"
          columns={2}
          onSaved={() => setSaved(t("saved"))}
          trigger={(open) => (
            <Button type="button" variant="secondary" size="sm" onClick={open} aria-label={`${t("edit")}: ${name(c)}`}>
              <Pencil className="h-4 w-4" aria-hidden="true" />
              {t("edit")}
            </Button>
          )}
        />
      </div>
    );
  };

  return (
    <>
      <Saved text={saved} />
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <p className="max-w-2xl text-[15px] text-muted">{t("intro")}</p>
        <EntityFormDialog
          title={t("newTitle")}
          fields={fields()}
          initial={blank(null)}
          endpoint="/api/v1/admin/categories"
          method="POST"
          columns={2}
          onSaved={() => setSaved(t("saved"))}
          trigger={(open) => (
            <Button type="button" onClick={open}>
              <Plus className="h-4 w-4" aria-hidden="true" />
              {t("add")}
            </Button>
          )}
        />
      </div>
      {tops.length === 0 ? (
        <p className="rounded-[14px] border border-dashed border-border-input bg-surface p-8 text-center text-muted">{t("empty")}</p>
      ) : (
        <ul className="space-y-3">
          {tops.map((c) => (
            <li key={c.id} className="overflow-hidden rounded-[14px] border border-border bg-surface">
              {row(c, false)}
              <ul className="divide-y divide-border border-t border-border bg-background/60">
                {categories
                  .filter((s) => s.parentId === c.id)
                  .map((s) => (
                    <li key={s.id}>{row(s, true)}</li>
                  ))}
                <li className="px-4 py-2 ps-10 md:ps-12">
                  <EntityFormDialog
                    title={t("addSub")}
                    fields={fields()}
                    initial={blank(c.id)}
                    endpoint="/api/v1/admin/categories"
                    method="POST"
                    columns={2}
                    onSaved={() => setSaved(t("saved"))}
                    trigger={(open) => (
                      <button type="button" onClick={open} className="inline-flex min-h-10 items-center gap-1.5 text-[14px] font-semibold text-primary hover:underline underline-offset-4">
                        <Plus className="h-4 w-4" aria-hidden="true" />
                        {t("addSub")}
                      </button>
                    )}
                  />
                </li>
              </ul>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

export function BrandAdmin({ brands }: { brands: AdminBrand[] }) {
  const t = useTranslations("admin.brands");
  const [saved, setSaved] = useState<string | null>(null);
  const fields: FieldDef[] = [
    { name: "name", label: t("name"), kind: "text", dir: "ltr", required: true, maxLength: 80 },
    { name: "slug", label: t("slug"), kind: "text", dir: "ltr", hint: t("slugHint"), maxLength: 80 },
  ];
  return (
    <>
      <Saved text={saved} />
      <div className="mb-4 flex justify-end">
        <EntityFormDialog
          title={t("newTitle")}
          fields={fields}
          initial={{ name: "", slug: "" }}
          endpoint="/api/v1/admin/brands"
          method="POST"
          onSaved={() => setSaved(t("saved"))}
          trigger={(open) => (
            <Button type="button" onClick={open}>
              <Plus className="h-4 w-4" aria-hidden="true" />
              {t("add")}
            </Button>
          )}
        />
      </div>
      {brands.length === 0 ? (
        <p className="rounded-[14px] border border-dashed border-border-input bg-surface p-8 text-center text-muted">{t("empty")}</p>
      ) : (
        <ul className="divide-y divide-border overflow-hidden rounded-[14px] border border-border bg-surface">
          {brands.map((b) => (
            <li key={b.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-4 py-3">
              <div className="min-w-0 flex-1">
                <p className="font-semibold">{b.name}</p>
                <p className="text-[13px] text-muted" dir="ltr">/{b.slug}</p>
              </div>
              <span className="text-[14px] text-muted">{t("products", { count: b.productCount })}</span>
              <EntityFormDialog
                title={t("editTitle")}
                fields={fields}
                initial={{ name: b.name, slug: b.slug }}
                endpoint={`/api/v1/admin/brands/${b.id}`}
                method="PATCH"
                onSaved={() => setSaved(t("saved"))}
                trigger={(open) => (
                  <Button type="button" variant="secondary" size="sm" onClick={open} aria-label={`${t("edit")}: ${b.name}`}>
                    <Pencil className="h-4 w-4" aria-hidden="true" />
                    {t("edit")}
                  </Button>
                )}
              />
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

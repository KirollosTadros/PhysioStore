"use client";
import { useState } from "react";
import { Lock, Pencil, Phone, Plus } from "lucide-react";
import { useTranslations } from "@/i18n/translate";
import { Button } from "@/components/ui/button";
import { EntityFormDialog, type FieldDef } from "./entity-form-dialog";
import { Saved } from "./taxonomy-admin";
import type { AdminProvider } from "@/lib/server/admin-ops";

/** Providers are private (staff and admins only); staff can read, admins edit. */
export function ProviderAdmin({ providers, canEdit }: { providers: AdminProvider[]; canEdit: boolean }) {
  const t = useTranslations("admin.providers");
  const [saved, setSaved] = useState<string | null>(null);
  const fields: FieldDef[] = [
    { name: "name", label: t("name"), kind: "text", required: true, maxLength: 120 },
    { name: "contactName", label: t("contactName"), kind: "text", maxLength: 120 },
    { name: "phone", label: t("phone"), kind: "text", dir: "ltr", maxLength: 40 },
    { name: "notes", label: t("notes"), kind: "textarea", maxLength: 1000 },
  ];
  return (
    <>
      <Saved text={saved} />
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <p className="inline-flex items-center gap-2 text-[14px] text-muted">
          <Lock className="h-4 w-4" aria-hidden="true" />
          {canEdit ? t("private") : t("staffReadOnly")}
        </p>
        {canEdit && (
          <EntityFormDialog
            title={t("newTitle")}
            fields={fields}
            initial={{ name: "", contactName: "", phone: "", notes: "" }}
            endpoint="/api/v1/admin/providers"
            method="POST"
            onSaved={() => setSaved(t("saved"))}
            trigger={(open) => (
              <Button type="button" onClick={open}>
                <Plus className="h-4 w-4" aria-hidden="true" />
                {t("add")}
              </Button>
            )}
          />
        )}
      </div>
      {providers.length === 0 ? (
        <p className="rounded-[14px] border border-dashed border-border-input bg-surface p-8 text-center text-muted">{t("empty")}</p>
      ) : (
        <ul className="grid gap-3 md:grid-cols-2">
          {providers.map((p) => (
            <li key={p.id} className="flex flex-col rounded-[14px] border border-border bg-surface p-4">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-semibold text-ink">{p.name}</p>
                  {p.contactName && <p className="text-[14px] text-muted">{p.contactName}</p>}
                </div>
                <span className="shrink-0 rounded-full bg-neutral-bg px-2.5 py-0.5 text-[12px] font-semibold text-neutral-fg">{t("products", { count: p.productCount })}</span>
              </div>
              {p.phone && (
                <a href={`tel:${p.phone}`} className="mt-2 inline-flex min-h-9 w-fit items-center gap-1.5 text-[14px] font-semibold text-primary" dir="ltr">
                  <Phone className="h-4 w-4" aria-hidden="true" />
                  {p.phone}
                </a>
              )}
              {p.notes && <p className="mt-2 whitespace-pre-line text-[14px] text-muted">{p.notes}</p>}
              {canEdit && (
                <div className="mt-auto pt-3">
                  <EntityFormDialog
                    title={t("edit")}
                    fields={fields}
                    initial={{ name: p.name, contactName: p.contactName ?? "", phone: p.phone ?? "", notes: p.notes ?? "" }}
                    endpoint={`/api/v1/admin/providers/${p.id}`}
                    method="PATCH"
                    onSaved={() => setSaved(t("saved"))}
                    trigger={(open) => (
                      <Button type="button" variant="secondary" size="sm" onClick={open} aria-label={`${t("edit")}: ${p.name}`}>
                        <Pencil className="h-4 w-4" aria-hidden="true" />
                        {t("editShort")}
                      </Button>
                    )}
                  />
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

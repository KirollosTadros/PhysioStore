"use client";
import { useState } from "react";
import { MapPin, Pencil, Plus, Star, Trash2 } from "lucide-react";
import { useLocale } from "next-intl";
import { useTranslations } from "@/i18n/translate";
import { useRouter } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { FormAlert } from "@/components/ui/field";
import type { Governorate } from "@/lib/types";
import { api } from "./api";
import { AddressFields, addressPayload, emptyAddress, validateAddress, type AddressValues } from "./address-fields";
import { addressLines, type AddressLike } from "./address-summary";

export interface SavedAddress extends AddressLike {
  id: string;
  isDefault: boolean;
}

const toValues = (a: SavedAddress): AddressValues => ({
  recipientName: a.recipientName ?? "",
  governorateId: String(a.governorateId),
  city: a.city,
  street: a.street,
  building: a.building,
  floor: a.floor ?? "",
  apartment: a.apartment ?? "",
  landmark: a.landmark ?? "",
});

/** ACC-5: up to 10 addresses, one default. */
export function AddressBook({ addresses, governorates }: { addresses: SavedAddress[]; governorates: Governorate[] }) {
  const t = useTranslations("addresses");
  const tc = useTranslations("common");
  const locale = useLocale();
  const router = useRouter();
  const [editing, setEditing] = useState<string | "new" | null>(addresses.length === 0 ? "new" : null);
  const [values, setValues] = useState<AddressValues>(emptyAddress);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ tone: "success" | "danger"; text: string } | null>(null);
  const labels = { building: t("building"), floor: t("floor"), apartment: t("apartment") };

  const startEdit = (a: SavedAddress | null) => {
    setEditing(a ? a.id : "new");
    setValues(a ? toValues(a) : emptyAddress);
    setErrors({});
    setNotice(null);
  };

  async function save() {
    const errs = validateAddress(values, tc("required")) as Record<string, string>;
    setErrors(errs);
    if (Object.keys(errs).length) {
      document.getElementById(`ab-${Object.keys(errs)[0]}`)?.focus();
      return;
    }
    setBusy(true);
    const r = editing === "new" ? await api("/api/v1/me/addresses", "POST", addressPayload(values)) : await api(`/api/v1/me/addresses/${editing}`, "PATCH", addressPayload(values));
    setBusy(false);
    if (!r.ok) {
      if (r.fields?._ === "too_many_addresses") setNotice({ tone: "danger", text: t("limit") });
      else {
        const f: Record<string, string> = {};
        for (const k of Object.keys(r.fields ?? {})) f[k] = tc("required");
        setErrors(f);
        if (!Object.keys(f).length) setNotice({ tone: "danger", text: tc("errorBody") });
      }
      return;
    }
    setEditing(null);
    setNotice({ tone: "success", text: t("savedMsg") });
    router.refresh();
  }

  async function act(fn: () => Promise<{ ok: boolean }>, success: string) {
    setBusy(true);
    const r = await fn();
    setBusy(false);
    setNotice(r.ok ? { tone: "success", text: success } : { tone: "danger", text: tc("errorBody") });
    router.refresh();
  }

  const form = (
    <div className="rounded-[14px] border border-primary/40 bg-surface p-5 md:p-6">
      <h2 className="mb-4 text-[18px] font-bold text-ink">{editing === "new" ? t("newTitle") : t("editTitle")}</h2>
      <AddressFields value={values} onChange={setValues} errors={errors} governorates={governorates} locale={locale} idPrefix="ab" />
      <div className="mt-5 flex flex-wrap gap-3">
        <Button onClick={save} disabled={busy}>
          {t("saveAddress")}
        </Button>
        {addresses.length > 0 && (
          <Button variant="ghost" onClick={() => setEditing(null)}>
            {tc("cancel")}
          </Button>
        )}
      </div>
    </div>
  );

  return (
    <div className="space-y-4">
      {notice && <FormAlert tone={notice.tone}>{notice.text}</FormAlert>}
      {addresses.length === 0 && editing !== "new" && <p className="text-muted">{t("empty")}</p>}
      <ul className="grid gap-3 md:grid-cols-2">
        {addresses.map((a) => {
          if (editing === a.id) return <li key={a.id} className="md:col-span-2">{form}</li>;
          const lines = addressLines(a, governorates, locale, labels);
          return (
            <li key={a.id} className="flex flex-col rounded-[14px] border border-border bg-surface p-5">
              <div className="flex items-start gap-3">
                <MapPin className="mt-0.5 h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
                <div className="min-w-0 flex-1 text-[15px] leading-relaxed">
                  <p className="font-semibold text-ink">{lines.line1}</p>
                  <p className="text-muted">{lines.line2}</p>
                  {a.landmark && <p className="text-muted">{a.landmark}</p>}
                  {a.recipientName && <p className="text-muted">{a.recipientName}</p>}
                </div>
                {a.isDefault && (
                  <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-primary-tint px-2.5 py-1 text-[12px] font-semibold text-primary-deep">
                    <Star className="h-3 w-3" aria-hidden="true" />
                    {t("default")}
                  </span>
                )}
              </div>
              <div className="mt-4 flex flex-wrap gap-2 border-t border-border pt-3">
                <Button variant="ghost" size="sm" onClick={() => startEdit(a)} aria-label={`${t("edit")}: ${lines.line1}`}>
                  <Pencil className="h-4 w-4" aria-hidden="true" />
                  {t("edit")}
                </Button>
                {!a.isDefault && (
                  <Button variant="ghost" size="sm" disabled={busy} onClick={() => act(() => api(`/api/v1/me/addresses/${a.id}`, "PATCH", { isDefault: true }), t("savedMsg"))}>
                    <Star className="h-4 w-4" aria-hidden="true" />
                    {t("makeDefault")}
                  </Button>
                )}
                <ConfirmDialog
                  title={t("removeTitle")}
                  body={t("removeBody")}
                  confirmLabel={t("remove")}
                  cancelLabel={tc("cancel")}
                  danger
                  onConfirm={() => act(() => api(`/api/v1/me/addresses/${a.id}`, "DELETE"), t("removed"))}
                  trigger={(open) => (
                    <Button variant="ghost" size="sm" disabled={busy} onClick={open} className="text-danger-fg hover:bg-danger-bg">
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                      {t("remove")}
                    </Button>
                  )}
                />
              </div>
            </li>
          );
        })}
      </ul>
      {editing === "new"
        ? form
        : addresses.length < 10 && (
            <Button variant="secondary" onClick={() => startEdit(null)}>
              <Plus className="h-4 w-4" aria-hidden="true" />
              {t("add")}
            </Button>
          )}
      {addresses.length >= 10 && <p className="text-[14px] text-muted">{t("limit")}</p>}
    </div>
  );
}

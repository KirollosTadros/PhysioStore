"use client";
import { useTranslations } from "@/i18n/translate";
import { SelectField, TextField } from "@/components/ui/field";
import type { Governorate } from "@/lib/types";

export interface AddressValues {
  recipientName: string;
  governorateId: string;
  city: string;
  street: string;
  building: string;
  floor: string;
  apartment: string;
  landmark: string;
}

export const emptyAddress: AddressValues = { recipientName: "", governorateId: "", city: "", street: "", building: "", floor: "", apartment: "", landmark: "" };

export function addressPayload(v: AddressValues) {
  return {
    recipientName: v.recipientName || null,
    governorateId: Number(v.governorateId),
    city: v.city,
    street: v.street,
    building: v.building,
    floor: v.floor || null,
    apartment: v.apartment || null,
    landmark: v.landmark || null,
  };
}

export function validateAddress(v: AddressValues, required: string): Partial<Record<keyof AddressValues, string>> {
  const e: Partial<Record<keyof AddressValues, string>> = {};
  for (const k of ["governorateId", "city", "street", "building"] as const) if (!v[k].trim()) e[k] = required;
  return e;
}

/** ACC-5 fields. Governorate list comes from the server with delivery fees. */
export function AddressFields({
  value,
  onChange,
  errors,
  governorates,
  locale,
  idPrefix,
}: {
  value: AddressValues;
  onChange: (v: AddressValues) => void;
  errors: Partial<Record<keyof AddressValues, string>>;
  governorates: Governorate[];
  locale: string;
  idPrefix: string;
}) {
  const t = useTranslations("addresses");
  const tc = useTranslations("common");
  const set = (k: keyof AddressValues) => (e: { target: { value: string } }) => onChange({ ...value, [k]: e.target.value });
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <SelectField id={`${idPrefix}-governorateId`} label={t("governorate")} required value={value.governorateId} onChange={set("governorateId")} error={errors.governorateId} autoComplete="address-level1">
        <option value="">{t("chooseGovernorate")}</option>
        {governorates.map((g) => (
          <option key={g.id} value={g.id}>
            {locale === "ar" ? g.nameAr : g.nameEn}
          </option>
        ))}
      </SelectField>
      <TextField id={`${idPrefix}-city`} label={t("city")} required value={value.city} onChange={set("city")} error={errors.city} maxLength={120} autoComplete="address-level2" />
      <TextField id={`${idPrefix}-street`} wrapperClassName="sm:col-span-2" label={t("street")} required value={value.street} onChange={set("street")} error={errors.street} maxLength={200} autoComplete="address-line1" />
      <div className="grid grid-cols-2 gap-3 sm:col-span-2 sm:grid-cols-3">
        <TextField id={`${idPrefix}-building`} wrapperClassName="col-span-2 sm:col-span-1" label={t("building")} required value={value.building} onChange={set("building")} error={errors.building} maxLength={60} />
        <TextField id={`${idPrefix}-floor`} label={t("floor")} optionalLabel={tc("optional")} value={value.floor} onChange={set("floor")} maxLength={30} />
        <TextField id={`${idPrefix}-apartment`} label={t("apartment")} optionalLabel={tc("optional")} value={value.apartment} onChange={set("apartment")} maxLength={30} />
      </div>
      <TextField id={`${idPrefix}-landmark`} wrapperClassName="sm:col-span-2" label={t("landmark")} optionalLabel={tc("optional")} value={value.landmark} onChange={set("landmark")} maxLength={200} />
      <TextField id={`${idPrefix}-recipientName`} wrapperClassName="sm:col-span-2" label={t("recipient")} optionalLabel={tc("optional")} hint={t("recipientHint")} value={value.recipientName} onChange={set("recipientName")} maxLength={120} autoComplete="name" />
    </div>
  );
}

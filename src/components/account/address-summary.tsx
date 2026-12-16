import type { Governorate } from "@/lib/types";

export interface AddressLike {
  recipientName: string | null;
  governorateId: number;
  city: string;
  street: string;
  building: string;
  floor: string | null;
  apartment: string | null;
  landmark: string | null;
}

/** Two short lines: street and building details, then area and governorate. */
export function addressLines(a: AddressLike, governorates: Governorate[], locale: string, labels: { building: string; floor: string; apartment: string }) {
  const g = governorates.find((x) => x.id === a.governorateId);
  const gov = g ? (locale === "ar" ? g.nameAr : g.nameEn) : "";
  const sep = locale === "ar" ? "، " : ", ";
  const line1 = [a.street, `${labels.building} ${a.building}`, a.floor && `${labels.floor} ${a.floor}`, a.apartment && `${labels.apartment} ${a.apartment}`].filter(Boolean).join(sep);
  const line2 = [a.city, gov].filter(Boolean).join(sep);
  return { line1, line2, landmark: a.landmark, governorate: g ?? null };
}

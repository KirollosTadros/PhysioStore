import { clsx, type ClassValue } from "clsx";

export function cn(...inputs: ClassValue[]) {
  return clsx(inputs);
}

export function pick<T extends Record<string, unknown>>(row: T, field: string, locale: "ar" | "en"): string {
  return String(row[`${field}_${locale}`] ?? "");
}

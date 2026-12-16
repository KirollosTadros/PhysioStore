import { localDigits } from "@/lib/digits";

interface Translator {
  (key: string, values?: never, formats?: never): string;
  rich: (...args: never[]) => unknown;
  markup: (...args: never[]) => string;
  raw: (key: string) => unknown;
  has: (key: string) => boolean;
}

/** Wraps a next-intl translator so its text output uses the locale's digits. */
export function withLocalDigits<T>(t: T, locale: string): T {
  if (locale !== "ar") return t;
  const base = t as unknown as Translator;
  const wrapped = ((key: string, values?: never, formats?: never) => localDigits(base(key, values, formats), locale)) as Translator;
  wrapped.rich = base.rich;
  wrapped.markup = (...args: never[]) => localDigits(base.markup(...args), locale);
  wrapped.raw = base.raw;
  wrapped.has = base.has;
  return wrapped as unknown as T;
}

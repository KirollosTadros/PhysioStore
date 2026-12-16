// Arabic pages show Arabic-Indic digits (٠١٢٣٤٥٦٧٨٩): prices, quantities,
// dates, counts and hours. Identifiers people copy or type elsewhere keep
// Western digits: any word with Latin letters, "@" or "+" (order numbers
// such as PS-1001, emails, model numbers, international phone numbers).
// See DECISIONS D9.

const ARABIC = "٠١٢٣٤٥٦٧٨٩";

function convertWord(word: string): string {
  if (!/[0-9]/.test(word) || /[A-Za-z@+_]/.test(word)) return word;
  return word
    .replace(/(\d),(?=\d{3}(?!\d))/g, "$1٬") // thousands separator
    .replace(/(\d)\.(?=\d)/g, "$1٫") // decimal separator
    .replace(/[0-9]/g, (d) => ARABIC[Number(d)]);
}

/** Western digits to Arabic-Indic, leaving identifiers alone. */
export function arabicDigits(text: string): string {
  return text.replace(/\S+/g, convertWord);
}

/** Arabic-Indic digits for Arabic, unchanged for English. */
export function localDigits(text: string, locale: string): string {
  return locale === "ar" ? arabicDigits(text) : text;
}

/** A plain number in the page's digits, e.g. 1,250 or ١٬٢٥٠. */
export function formatNumber(n: number, locale: string): string {
  return new Intl.NumberFormat(locale === "ar" ? "ar-EG" : "en-US").format(n);
}

/** Arabic-Indic or Persian digits typed into a field, as Western digits. */
export function westernDigits(text: string): string {
  return text
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0))
    .replace(/٫/g, ".")
    .replace(/٬/g, ",");
}

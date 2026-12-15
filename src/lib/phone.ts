/**
 * ACC-4: store Egyptian mobiles as +201XXXXXXXXX; accept 01XXXXXXXXX,
 * 201XXXXXXXXX, +20 1XX XXX XXXX and Arabic-Indic digits.
 */
export function normalizeEgyptianMobile(input: string): string | null {
  const ascii = input
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0))
    .replace(/[\s\-().]/g, "");
  let digits = ascii;
  if (digits.startsWith("+")) digits = digits.slice(1);
  if (digits.startsWith("0020")) digits = digits.slice(2);
  if (digits.startsWith("20")) digits = "0" + digits.slice(2);
  if (!/^01[0125]\d{8}$/.test(digits)) return null;
  return "+2" + digits;
}

/** +201012345678 -> 0101 234 5678 for display. */
export function formatEgyptianMobile(stored: string): string {
  const local = stored.startsWith("+2") ? stored.slice(2) : stored;
  return local.replace(/^(\d{4})(\d{3})(\d{4})$/, "$1 $2 $3");
}

import { describe, expect, it } from "vitest";
import { arabicDigits, formatNumber, localDigits, westernDigits } from "@/lib/digits";
import { formatDate, formatDateTime, formatAge } from "@/lib/dates";

// D9: Arabic pages use Arabic-Indic digits; identifiers keep Western digits.
describe("digits", () => {
  it("converts numbers in Arabic text, with Arabic separators", () => {
    expect(arabicDigits("نرد خلال 24 ساعة")).toBe("نرد خلال ٢٤ ساعة");
    expect(arabicDigits("بين 0 و10,000.")).toBe("بين ٠ و١٠٬٠٠٠.");
    expect(arabicDigits("1.5 كجم")).toBe("١٫٥ كجم");
  });
  it("keeps identifiers people copy or type elsewhere", () => {
    expect(arabicDigits("الطلب PS-1001")).toBe("الطلب PS-1001");
    expect(arabicDigits("staff1@physio-store.test")).toBe("staff1@physio-store.test");
    expect(arabicDigits("+201001234567")).toBe("+201001234567");
    expect(arabicDigits("HIL12")).toBe("HIL12");
  });
  it("changes nothing in English", () => {
    expect(localDigits("within 24 hours", "en")).toBe("within 24 hours");
    expect(formatNumber(1250, "en")).toBe("1,250");
    expect(formatNumber(1250, "ar")).toBe("١٬٢٥٠");
  });
  it("reads Arabic-Indic and Persian digits typed into fields", () => {
    expect(westernDigits("٠١٠٠ ١٢٣ ٤٥٦٧")).toBe("0100 123 4567");
    expect(westernDigits("۱۲۳٫۵")).toBe("123.5");
  });
  it("dates and ages use the page's digits", () => {
    const iso = "2026-12-18T15:00:00Z"; // 5 PM Cairo
    expect(formatDateTime(iso, "en")).toBe("18 Dec, 5:00 PM");
    expect(formatDateTime(iso, "ar")).not.toMatch(/[0-9]/);
    expect(formatDateTime(iso, "ar")).toContain("١٨");
    expect(formatDate(iso, "ar")).toContain("٢٠٢٦");
    expect(formatAge(new Date(Date.now() - 26 * 3600e3).toISOString(), "ar")).toBe("٢٦ س");
  });
});

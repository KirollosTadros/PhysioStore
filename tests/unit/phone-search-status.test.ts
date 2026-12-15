import { describe, expect, it } from "vitest";
import { normalizeEgyptianMobile, formatEgyptianMobile } from "@/lib/phone";
import { normalizeSearch } from "@/lib/search";
import { canTransition, ORDER_STATUSES } from "@/lib/orders/status";
import { safeNext } from "@/lib/safe-next";

describe("phone (ACC-4)", () => {
  it.each([
    ["01012345678", "+201012345678"],
    ["+20 101 234 5678", "+201012345678"],
    ["201112345678", "+201112345678"],
    ["٠١٢٢٣٤٥٦٧٨٩", "+201223456789"],
    ["01512345678", "+201512345678"],
  ])("normalises %s", (input, out) => expect(normalizeEgyptianMobile(input)).toBe(out));
  it.each(["0101234567", "01312345678", "1012345678", "+441234567890", ""])("rejects %s", (input) =>
    expect(normalizeEgyptianMobile(input)).toBeNull(),
  );
  it("formats for display", () => expect(formatEgyptianMobile("+201012345678")).toBe("0101 234 5678"));
});

describe("search normalisation (SRC-4)", () => {
  it("treats Arabic variants as equal and ignores diacritics", () => {
    expect(normalizeSearch("أجهزة")).toBe(normalizeSearch("اجهزه"));
    expect(normalizeSearch("إسعاف")).toBe("اسعاف");
    expect(normalizeSearch("مستشفى")).toBe("مستشفي");
    expect(normalizeSearch("الطَّبِيعِيّ")).toBe("الطبيعي");
    expect(normalizeSearch("  TENS   Unit ")).toBe("tens unit");
  });
});

describe("order state machine (section 4)", () => {
  it("allows the documented moves", () => {
    expect(canTransition("requested", "checking")).toBe(true);
    expect(canTransition("quoted", "accepted")).toBe(true);
    expect(canTransition("expired", "checking")).toBe(true);
    expect(canTransition("shipped", "delivered")).toBe(true);
  });
  it("rejects undocumented moves", () => {
    expect(canTransition("requested", "shipped")).toBe(false);
    expect(canTransition("delivered", "cancelled")).toBe(false);
    expect(canTransition("quoted", "cancelled")).toBe(false);
    for (const s of ORDER_STATUSES) expect(canTransition("cancelled", s)).toBe(false);
  });
});

describe("safeNext", () => {
  it("only allows relative paths", () => {
    expect(safeNext("/en/account", "/x")).toBe("/en/account");
    expect(safeNext("//evil.com", "/x")).toBe("/x");
    expect(safeNext("https://evil.com", "/x")).toBe("/x");
    expect(safeNext("/\\evil.com", "/x")).toBe("/x");
  });
});

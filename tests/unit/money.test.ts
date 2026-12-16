import { describe, expect, it } from "vitest";
import { formatPrice, formatPriceRange, parseEgpToPiasters, rangesOverlap } from "@/lib/money";

describe("money", () => {
  it("formats ranges in both languages (section 10)", () => {
    expect(formatPriceRange(500000, 700000, "en")).toBe("EGP 5,000 – 7,000");
    expect(formatPriceRange(500000, 700000, "ar")).toBe("٥٬٠٠٠ – ٧٬٠٠٠ ج.م"); // D9: Arabic-Indic digits
  });
  it('shows "About" when min equals max (CAT-3)', () => {
    expect(formatPriceRange(40000, 40000, "en")).toBe("About EGP 400");
    expect(formatPriceRange(40000, 40000, "ar")).toBe("حوالي ٤٠٠ ج.م");
  });
  it("keeps piasters when present", () => {
    expect(formatPrice(123450, "en")).toBe("EGP 1,234.50");
    expect(formatPrice(123450, "ar")).toBe("١٬٢٣٤٫٥٠ ج.م");
  });
  it("parses typed EGP, including Arabic digits", () => {
    expect(parseEgpToPiasters("5,000")).toBe(500000);
    expect(parseEgpToPiasters("٥٠٠٠")).toBe(500000);
    expect(parseEgpToPiasters("٥٬٠٠٠٫٥")).toBe(500050);
    expect(parseEgpToPiasters("۵۰۰")).toBe(50000); // Persian keyboard digits
    expect(parseEgpToPiasters("12.5")).toBe(1250);
    expect(parseEgpToPiasters("abc")).toBeNull();
  });
  it("matches any overlapping range (CAT-5)", () => {
    expect(rangesOverlap(5000, 7000, 6000, 9000)).toBe(true);
    expect(rangesOverlap(5000, 7000, 7000, null)).toBe(true);
    expect(rangesOverlap(5000, 7000, 7001, null)).toBe(false);
    expect(rangesOverlap(5000, 7000, null, 4999)).toBe(false);
  });
});

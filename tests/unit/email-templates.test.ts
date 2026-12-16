import { describe, expect, it } from "vitest";
import { EMAIL_TYPES, renderEmail } from "@/lib/email/templates";

const data = {
  orderId: "11111111-1111-4111-8111-111111111111",
  number: "PS-1234",
  customerName: "Mona <script>",
  estimateMin: 500000,
  estimateMax: 700000,
  total: 650000,
  expiresAt: "2026-12-18T10:00:00Z",
  reason: "Changed my mind",
  items: [{ nameAr: "جهاز تنس", nameEn: "TENS unit", quantity: 2, priceMin: 250000, priceMax: 350000 }],
};

describe("email templates (section 5)", () => {
  it.each(EMAIL_TYPES)("%s renders in both languages", (type) => {
    for (const lang of ["ar", "en"] as const) {
      const e = renderEmail(type, lang, data, "https://shop.example");
      expect(e.subject).toContain("PS-1234");
      expect(e.html).toContain("https://shop.example/");
      expect(e.text.length).toBeGreaterThan(20);
      // Customer data is escaped in HTML.
      expect(e.html).not.toContain("<script>");
      // No email link can change an order (acceptance: the quote link must not accept).
      expect(e.html).not.toMatch(/\/accept|\/decline|\/api\//);
    }
  });

  it("customer emails follow the saved language; staff emails are English", () => {
    const ar = renderEmail("quote_sent", "ar", data, "https://shop.example");
    expect(ar.html).toContain('dir="rtl"');
    expect(ar.subject).toMatch(/[؀-ۿ]/);
    expect(ar.html).toContain("https://shop.example/ar/account/orders/");
    // D9: Arabic emails use Arabic-Indic digits, like the site; order numbers stay as they are.
    expect(ar.text).toContain("٦٬٥٠٠ ج.م");
    expect(ar.subject).toContain("PS-1234");
    expect(ar.text.replace(/PS-\d+|https?:\S+/g, "")).not.toMatch(/[0-9]/);
    const en = renderEmail("quote_sent", "en", data, "https://shop.example");
    expect(en.html).toContain("/en/account/orders/");
    expect(en.text).toContain("EGP 6,500");
    const staff = renderEmail("order_requested_staff", "ar", data, "https://shop.example");
    expect(staff.subject).toBe("New order request PS-1234");
    expect(staff.html).toContain("/en/admin/orders/");
  });

  it("request email shows the estimate and says it is not final", () => {
    const e = renderEmail("order_requested_customer", "en", data, "https://shop.example");
    expect(e.text).toContain("EGP 5,000 – 7,000");
    expect(e.text).toContain("not a final price");
    expect(e.text).toContain("TENS unit × 2");
  });
});

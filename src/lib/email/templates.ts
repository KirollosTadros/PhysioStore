import { formatPrice, formatPriceRange } from "@/lib/money";
import { arabicDigits, formatNumber } from "@/lib/digits";

/**
 * Email templates (section 5). Each customer email is written in the
 * customer's saved language; staff emails are in English. Links only open
 * pages: no email link changes an order or accepts a quote.
 */
export type EmailType =
  | "order_requested_customer"
  | "order_requested_staff"
  | "order_cancelled"
  | "order_unavailable"
  | "order_shipped"
  | "order_delivered"
  | "quote_sent"
  | "quote_reminder"
  | "quote_expired"
  | "quote_accepted_customer"
  | "quote_accepted_staff"
  | "quote_declined_staff"
  | "requote_requested_staff";

export const EMAIL_TYPES: EmailType[] = [
  "order_requested_customer",
  "order_requested_staff",
  "order_cancelled",
  "order_unavailable",
  "order_shipped",
  "order_delivered",
  "quote_sent",
  "quote_reminder",
  "quote_expired",
  "quote_accepted_customer",
  "quote_accepted_staff",
  "quote_declined_staff",
  "requote_requested_staff",
];

export interface EmailData {
  orderId?: string;
  number?: string;
  customerName?: string | null;
  estimateMin?: number;
  estimateMax?: number;
  total?: number;
  expiresAt?: string;
  reason?: string | null;
  items?: { nameAr: string; nameEn: string; quantity: number; priceMin: number; priceMax: number }[];
}

export interface RenderedEmail {
  subject: string;
  html: string;
  text: string;
}

type Lang = "ar" | "en";

interface Copy {
  subject: string;
  heading: string;
  body: string[];
  cta?: string;
  link?: string;
  showItems?: boolean;
  showEstimate?: boolean;
  showTotal?: boolean;
}

function dateTime(iso: string | undefined, lang: Lang) {
  if (!iso) return "";
  return new Intl.DateTimeFormat(lang === "ar" ? "ar-EG" : "en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "Africa/Cairo" }).format(new Date(iso));
}

function copyFor(type: EmailType, lang: Lang, d: EmailData, site: string): Copy {
  const n = d.number ?? "";
  const orderLink = `${site}/${lang}/account/orders/${d.orderId}`;
  const adminLink = `${site}/en/admin/orders/${d.orderId}`;
  const name = d.customerName?.trim() || (lang === "ar" ? "عميلنا العزيز" : "there");
  const hi = lang === "ar" ? `مرحبًا ${name}،` : `Hello ${name},`;
  const ar = lang === "ar";
  switch (type) {
    case "order_requested_customer":
      return ar
        ? { subject: `استلمنا طلبك ${n}`, heading: "استلمنا طلبك", body: [hi, "شكرًا لطلبك. سنؤكد السعر والتوفر خلال 24 ساعة.", "هذا ليس سعرًا نهائيًا، ولن تدفع أي شيء الآن."], cta: "عرض الطلب", link: orderLink, showItems: true, showEstimate: true }
        : { subject: `We received your request ${n}`, heading: "We received your request", body: [hi, "Thank you. We'll confirm the price and availability within 24 hours.", "This is not a final price, and you don't pay anything now."], cta: "View your request", link: orderLink, showItems: true, showEstimate: true };
    case "order_requested_staff":
      return { subject: `New order request ${n}`, heading: `New request ${n}`, body: [`From ${d.customerName ?? "a customer"}. Check prices with providers and send a quote within 24 hours.`], cta: "Open in admin", link: adminLink, showItems: true, showEstimate: true };
    case "order_cancelled":
      return ar
        ? { subject: `تم إلغاء الطلب ${n}`, heading: "تم إلغاء طلبك", body: [hi, `تم إلغاء الطلب ${n}.`, ...(d.reason ? [`السبب: ${d.reason}`] : []), "يمكنك إرسال طلب جديد في أي وقت."], cta: "عرض الطلب", link: orderLink }
        : { subject: `Order ${n} was cancelled`, heading: "Your order was cancelled", body: [hi, `Order ${n} was cancelled.`, ...(d.reason ? [`Reason: ${d.reason}`] : []), "You can send a new request at any time."], cta: "View order", link: orderLink };
    case "order_unavailable":
      return ar
        ? { subject: `المنتجات غير متوفرة حاليًا – ${n}`, heading: "للأسف، المنتجات غير متوفرة", body: [hi, "لم نتمكن من توفير المنتجات المطلوبة لدى موردينا حاليًا.", "راسلنا على واتساب وسنقترح عليك بديلًا مناسبًا."], cta: "عرض الطلب", link: orderLink }
        : { subject: `Items not available – ${n}`, heading: "Sorry, these items are not available", body: [hi, "We could not find the requested items with our providers right now.", "Message us on WhatsApp and we'll suggest an alternative."], cta: "View order", link: orderLink };
    case "order_shipped":
      return ar
        ? { subject: `طلبك ${n} في الطريق`, heading: "طلبك في الطريق", body: [hi, "خرج طلبك للتوصيل. جهّز المبلغ للدفع عند الاستلام."], cta: "عرض الطلب", link: orderLink, showTotal: true }
        : { subject: `Your order ${n} is on the way`, heading: "Your order is on the way", body: [hi, "Your order is out for delivery. Please have the amount ready to pay on delivery."], cta: "View order", link: orderLink, showTotal: true };
    case "order_delivered":
      return ar
        ? { subject: `تم توصيل طلبك ${n}`, heading: "تم التوصيل", body: [hi, "تم توصيل طلبك. شكرًا لثقتك في فيزيو ستور.", "إذا احتجت أي مساعدة في استخدام الجهاز أو الضمان، راسلنا على واتساب."], cta: "عرض الطلب", link: orderLink }
        : { subject: `Your order ${n} was delivered`, heading: "Delivered", body: [hi, "Your order was delivered. Thank you for choosing PhysioStore.", "If you need help with the device or its warranty, message us on WhatsApp."], cta: "View order", link: orderLink };
    case "quote_sent":
      return ar
        ? { subject: `السعر النهائي لطلبك ${n} جاهز`, heading: "السعر النهائي جاهز", body: [hi, "أكدنا السعر والتوفر لطلبك. راجع التفاصيل واقبل السعر من صفحة الطلب.", `السعر صالح حتى ${dateTime(d.expiresAt, lang)}.`], cta: "راجع السعر", link: orderLink, showTotal: true }
        : { subject: `Your confirmed price for ${n} is ready`, heading: "Your confirmed price is ready", body: [hi, "We confirmed the price and availability. Review the details and accept on your order page.", `This price is valid until ${dateTime(d.expiresAt, lang)}.`], cta: "Review your price", link: orderLink, showTotal: true };
    case "quote_reminder":
      return ar
        ? { subject: `تذكير: السعر لطلبك ${n} ينتهي قريبًا`, heading: "السعر ينتهي قريبًا", body: [hi, `السعر المؤكد لطلبك صالح حتى ${dateTime(d.expiresAt, lang)}.`, "راجع السعر واقبله قبل انتهاء المدة."], cta: "راجع السعر", link: orderLink }
        : { subject: `Reminder: your price for ${n} expires soon`, heading: "Your price expires soon", body: [hi, `Your confirmed price is valid until ${dateTime(d.expiresAt, lang)}.`, "Review and accept it before it expires."], cta: "Review your price", link: orderLink };
    case "quote_expired":
      return ar
        ? { subject: `انتهت صلاحية السعر لطلبك ${n}`, heading: "انتهت صلاحية السعر", body: [hi, "انتهت مدة السعر المؤكد. يمكنك طلب سعر جديد من صفحة الطلب."], cta: "اطلب سعرًا جديدًا", link: orderLink }
        : { subject: `Your price for ${n} has expired`, heading: "Your price has expired", body: [hi, "The confirmed price has expired. You can ask for a new price on your order page."], cta: "Ask for a new price", link: orderLink };
    case "quote_accepted_customer":
      return ar
        ? { subject: `تم تأكيد طلبك ${n}`, heading: "تم تأكيد طلبك", body: [hi, "شكرًا لقبول السعر. سنجهز طلبك ونتواصل معك قبل التوصيل.", "الدفع نقدًا عند الاستلام."], cta: "عرض الطلب", link: orderLink, showTotal: true }
        : { subject: `Your order ${n} is confirmed`, heading: "Your order is confirmed", body: [hi, "Thank you for accepting the price. We'll prepare your order and contact you before delivery.", "Pay cash on delivery."], cta: "View order", link: orderLink, showTotal: true };
    case "quote_accepted_staff":
      return { subject: `Quote accepted ${n}`, heading: `Quote accepted ${n}`, body: [`${d.customerName ?? "The customer"} accepted the quote. Start preparing the order.`], cta: "Open in admin", link: adminLink, showTotal: true };
    case "quote_declined_staff":
      return { subject: `Quote declined ${n}`, heading: `Quote declined ${n}`, body: [`${d.customerName ?? "The customer"} declined the quote.`], cta: "Open in admin", link: adminLink };
    case "requote_requested_staff":
      return { subject: `New price requested ${n}`, heading: `New price requested ${n}`, body: [`${d.customerName ?? "The customer"} asked for a new quote after the last one expired.`], cta: "Open in admin", link: adminLink, showItems: true };
  }
}

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

export function renderEmail(type: EmailType, language: Lang, data: EmailData, siteUrl: string): RenderedEmail {
  const lang: Lang = type.endsWith("_staff") ? "en" : language;
  const c = copyFor(type, lang, data, siteUrl.replace(/\/$/, ""));
  if (lang === "ar") {
    // D9: Arabic-Indic digits in our own text. A reason typed by staff stays as typed.
    const typed = data.reason?.trim();
    c.subject = arabicDigits(c.subject);
    c.heading = arabicDigits(c.heading);
    c.body = c.body.map((para) => (typed && para.includes(typed) ? para : arabicDigits(para)));
  }
  const qty = (n: number) => formatNumber(n, lang);
  const dir = lang === "ar" ? "rtl" : "ltr";
  const align = lang === "ar" ? "right" : "left";
  const brand = lang === "ar" ? "فيزيو ستور" : "PhysioStore";
  const items = c.showItems ? data.items ?? [] : [];
  const estimateLabel = lang === "ar" ? "السعر التقديري (بدون التوصيل)" : "Estimated total (excluding delivery)";
  const totalLabel = lang === "ar" ? "الإجمالي" : "Total";
  const estimate = c.showEstimate && data.estimateMax ? formatPriceRange(data.estimateMin ?? 0, data.estimateMax, lang) : null;
  const total = c.showTotal && data.total ? formatPrice(data.total, lang) : null;

  const rows = items
    .map(
      (i) => `<tr><td style="padding:8px 0;border-bottom:1px solid #e3e8ef;font-size:15px;color:#0f1c2e">${esc(lang === "ar" ? i.nameAr : i.nameEn)} × ${qty(i.quantity)}</td><td style="padding:8px 0;border-bottom:1px solid #e3e8ef;font-size:14px;color:#56627a;text-align:${lang === "ar" ? "left" : "right"};white-space:nowrap">${esc(formatPriceRange(i.priceMin * i.quantity, i.priceMax * i.quantity, lang))}</td></tr>`,
    )
    .join("");

  const html = `<!doctype html>
<html lang="${lang}" dir="${dir}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(c.subject)}</title></head>
<body style="margin:0;background:#f4f6f9;font-family:Segoe UI,Tahoma,Arial,sans-serif">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f4f6f9;padding:24px 12px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:14px;border:1px solid #dee4ec;overflow:hidden" dir="${dir}">
<tr><td style="background:#0c2340;padding:18px 24px;color:#ffffff;font-size:18px;font-weight:700;text-align:${align}">${brand}</td></tr>
<tr><td style="padding:24px;text-align:${align}">
<h1 style="margin:0 0 12px;font-size:22px;color:#0f1c2e">${esc(c.heading)}</h1>
${c.body.map((p) => `<p style="margin:0 0 10px;font-size:16px;line-height:1.6;color:#0f1c2e">${esc(p)}</p>`).join("")}
${rows ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:12px 0">${rows}</table>` : ""}
${estimate ? `<p style="margin:8px 0;font-size:15px;color:#56627a">${estimateLabel}: <strong style="color:#0f1c2e">${esc(estimate)}</strong></p>` : ""}
${total ? `<p style="margin:8px 0;font-size:16px;color:#56627a">${totalLabel}: <strong style="color:#0f1c2e">${esc(total)}</strong></p>` : ""}
${c.link ? `<p style="margin:20px 0 4px"><a href="${esc(c.link)}" style="display:inline-block;background:#1d4e89;color:#ffffff;text-decoration:none;font-weight:700;font-size:16px;padding:12px 22px;border-radius:8px">${esc(c.cta ?? "")}</a></p>` : ""}
</td></tr>
<tr><td style="padding:16px 24px;background:#f4f6f9;font-size:13px;color:#56627a;text-align:${align}">${lang === "ar" ? "وصلتك هذه الرسالة لأن لديك طلبًا في فيزيو ستور." : "You received this email because you have an order with PhysioStore."}</td></tr>
</table></td></tr></table></body></html>`;

  const text = [
    c.heading,
    "",
    ...c.body,
    ...(items.length ? ["", ...items.map((i) => `- ${lang === "ar" ? i.nameAr : i.nameEn} × ${qty(i.quantity)}`)] : []),
    ...(estimate ? ["", `${estimateLabel}: ${estimate}`] : []),
    ...(total ? ["", `${totalLabel}: ${total}`] : []),
    ...(c.link ? ["", `${c.cta}: ${c.link}`] : []),
    "",
    brand,
  ].join("\n");

  return { subject: c.subject, html, text };
}

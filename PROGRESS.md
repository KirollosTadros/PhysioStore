# Progress (resume from here)

Branch: `main` on `KirollosTadros/PhysioStore` (CI runs on every push). Local stack: `supabase start` (images already pulled), `npm run dev`, `npm run demo:seed`.

## Done
- [x] Step 1: Next.js 16 + Tailwind 4 theme (section 10 tokens), `/ar` + `/en` via next-intl, sample catalogue (seed.sql, SVG renders).
- [x] Step 2: Home, product, quote review pages (`/account/orders/[id]`).
- [x] Step 3: Screenshot loop x3 on those pages (`screenshots/design-r1..r3`).
- DB: schema, RLS, business-rule functions, search, storage, cron (supabase/migrations).
- Auth pages: sign-in, register, forgot/reset password, MFA (TOTP), OAuth callback.
- Customer API: orders, cancel, requote, accept/decline quotes. Public catalogue API.
- [x] **M2 done**: Vitest suites (unit, DB/RLS, API with Bearer tokens) = 101 passing; `/me`, `/me/addresses`, account deletion; lint, typecheck, build clean; CI workflow at `.github/workflows/ci.yml` (running since 16 Dec); code on GitHub at `KirollosTadros/PhysioStore`.

- [x] **M3 done**: listing/category/search pages with filters (screenshots `m3-r1..r5`); admin shell; products list; product editor with uploads, preview, publish checks; categories and brands admin (screenshots `m3-admin-r1..r5`); Playwright e2e `tests/e2e/admin-product.spec.ts` proves "admin adds and publishes; found in both languages". 125 Vitest tests + 1 e2e passing.

- [x] **M4 done**: cart, complete profile (ACC-2), checkout with idempotent "Request order", orders list, address book, settings with account deletion; bilingual order emails via the outbox + `npm run jobs:emails` (Mailpit locally, Resend with a test-address guard); bilingual Supabase auth emails. E2E: Arabic 360 px journey registration → verify → profile → request (acceptance 13), guest cart kept after sign-in (acceptance 1); email retry (acceptance 10). Screenshots `m4-r1..r3`.

- [x] **M5 done**: admin dashboard (ADM-1), waiting list oldest first with >24 h highlight (ADM-2), order page with customer and provider contacts, history, internal notes and payments (ADM-3), quote editor with previous prices and provider costs (ADM-4), substitutes (QUO-3), versions (QUO-6), fulfilment statuses with every invalid change rejected, cash payments, providers, delivery fees, users and roles, settings, audit log (ADM-5). Tests: `tests/api/staff-orders-api.test.ts` (11) and e2e `tests/e2e/staff-quote-flow.spec.ts`. Screenshots `m5-r1..r4`.

## Next
- Stop here. M6 (launch) and Paymob are out of scope for this run. See MORNING_REPORT.md.

## How to check state
- `npm run typecheck && npm run lint && npm test && npm run build`
- `node scripts/screenshots.mjs <round> [regex]`

# Progress (resume from here)

Branch: `overnight-build`. Local stack: `supabase start` (images already pulled), `npm run dev`, `npm run demo:seed`.

## Done
- [x] Step 1: Next.js 16 + Tailwind 4 theme (section 10 tokens), `/ar` + `/en` via next-intl, sample catalogue (seed.sql, SVG renders).
- [x] Step 2: Home, product, quote review pages (`/account/orders/[id]`).
- [x] Step 3: Screenshot loop x3 on those pages (`screenshots/design-r1..r3`).
- DB: schema, RLS, business-rule functions, search, storage, cron (supabase/migrations).
- Auth pages: sign-in, register, forgot/reset password, MFA (TOTP), OAuth callback.
- Customer API: orders, cancel, requote, accept/decline quotes. Public catalogue API.
- [x] **M2 done**: Vitest suites (unit, DB/RLS, API with Bearer tokens) = 101 passing; `/me`, `/me/addresses`, account deletion; lint, typecheck, build clean; CI workflow at `ci/github-actions-ci.yml` (B3); private GitHub repo `KirollosTadros/physio-store`.

- [x] **M3 done**: listing/category/search pages with filters (screenshots `m3-r1..r5`); admin shell; products list; product editor with uploads, preview, publish checks; categories and brands admin (screenshots `m3-admin-r1..r5`); Playwright e2e `tests/e2e/admin-product.spec.ts` proves "admin adds and publishes; found in both languages". 125 Vitest tests + 1 e2e passing.

## Next
- M4: cart, checkout, complete profile, addresses, order pages, emails (outbox + sender job).
- M5: admin dashboard, waiting list, quote editor, providers, statuses, notes, payments, audit log, users/roles.

## How to check state
- `npm run typecheck && npm run lint && npm test && npm run build`
- `node scripts/screenshots.mjs <round> [regex]`

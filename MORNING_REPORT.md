# Morning report: PhysioStore overnight build

Branch `overnight-build` on the private GitHub repo `KirollosTadros/physio-store` (small commits, all pushed). Milestones M2 to M5 are done and run on local Supabase. As instructed, M6 and Paymob were not started. **There is no preview link** (blocker B1).

## What works

Everything below runs locally and is covered by the tests listed in the next section.

- **Site and theme**: `/ar` (default, right to left) and `/en`. The navy and gold theme replaced green at your request (D29). Home, listing with filters, category, search, product page, cart, checkout, account and the quote review page all work at 360, 768 and 1440 px.
- **Catalogue (M3)**: categories, brands, and a product editor with image upload, drafts, preview and publish checks. Search tolerates Arabic spelling, so `اجهزه` finds `أجهزة`.
- **Accounts (M2/M4)**: email registration with verification, password reset, profile completion, addresses, settings and account deletion. Staff and admins must use two-factor sign-in.
- **Order requests (M4)**:
  - The cart works for guests and is kept after sign-in.
  - Checkout uses "Request order" and is protected against duplicates.
  - The server rechecks every product and price range.
  - Customer and staff emails go through a queue that retries on failure.
- **Quotes and fulfilment (M5)**:
  - Dashboard; waiting list (oldest first, over 24 h highlighted).
  - Order page with customer and provider contacts, history, internal notes and payments.
  - Quote editor:
    - Provider costs, previous prices and a private margin.
    - An above-range warning, and substitutes for unavailable items.
    - Versions: a new version replaces the old one, which can then no longer be accepted.
  - Customer side: accept, decline, expiry and fresh-price requests.
  - Statuses run preparing → shipped → delivered, and every invalid change is rejected. Cash payments are recorded.
  - Admin screens: providers, delivery fees per governorate, users and roles (the last admin cannot be demoted), settings and an audit log.
- **Privacy**: customers never see other customers' orders, provider names, costs, notes or the audit log. Each of these is checked against the database directly and through the API.

## What doesn't work, or isn't done

- **No cloud deployment or preview** (B1). No Supabase or Vercel token was available, so everything runs on local Supabase.
- **CI is not running on GitHub** (B3). The GitHub token can't push workflow files; the workflow is ready at `ci/github-actions-ci.yml`.
- **Google sign-in is untested** (D28): there are no OAuth keys locally. Acceptance test 1 was run with email sign-in instead.
- **Real email sending is untested.** The Resend path exists, but only the local Mailpit inbox was used. Sending is limited to test addresses unless `EMAIL_TEST_ONLY=false`.
- **No production scheduler** (D25). The email and quote-expiry jobs run with `npm run jobs:emails [-- --watch]`. In production, a cron must call `/api/v1/internal/jobs/emails` and `/quotes`.
- **Acceptance test 14 is only partly proven.** Hidden drafts and uploads are tested, but the editor was only screenshotted at phone width, not driven by a phone test.
- **Not started on purpose**: M6 (launch, SEO, error tracking, SPF/DKIM/DMARC, backup restore, real products) and Paymob.
- **Fixed text**: "We reply within 24 hours" is fixed text until you answer question 2 in section 14 (D33).

## Test results (final run)

| Check | Result |
|---|---|
| `npm run lint` | clean |
| `npm run typecheck` | clean |
| `npm test` (Vitest: unit, database/RLS, API) | **12 files, 160 tests passed** |
| `npm run test:e2e` (Playwright) | **7 of 7 passed** |
| `npm run build` | succeeded |

The Playwright specs:
1. `customer-journey`: a new customer in Arabic at 360 px goes registration → email verification → profile → order request, and the emails are queued.
2. `guest-cart-sign-in`: the guest cart is kept after sign-in (English, 768 px).
3. `admin-product`: an admin creates, previews and publishes a product, and customers find it in both languages.
4. `staff-quote-flow`, the M5 done-when:
   - The admin prices one item and offers a substitute for the other.
   - The customer, in Arabic on a phone, sees no provider or cost and accepts.
   - The admin moves the order to delivered and records the cash.
5. `arabic-digits` (3 tests): 29 Arabic pages (shop, account, admin) show no Western digits outside identifiers (D9).

All 14 acceptance tests in section 13 are referenced by at least one test; the exceptions are noted above (1 used email instead of Google, 14 partly). No test was weakened. Two test mistakes were fixed (a wrong product slug and an over-broad text check). One real bug the tests found was fixed: history events from one transaction could appear out of order (D30).

## Client decisions since the report

- Quote expiry 48 hours: confirmed (D10).
- Arabic pages use Arabic digits (D9): done, including emails, inputs and search.
- The brand is "PhysioStore" on Arabic pages too (D38).

## Decisions to review

All 37 are in `DECISIONS.md`. These most need your eye:
- **D29 Brand colours**: navy `#1D4E89`, deep navy, gold accent.
- **D34 Cancelling**: after acceptance, only admins can cancel.
- **D33 Settings page**: only settings the system uses. WhatsApp is an env value and staff two-factor cannot be turned off.
- **D23 Auth emails**: Arabic body unless the user registered in English; the subject is bilingual.
- **D27 Duplicate requests**: handled with an idempotency key per request.

## Blockers

See `BLOCKERS.md`.
- **B1**: no Supabase or hosting tokens, so no cloud project and no preview.
- **B2**: the disk is almost full (about 0.5 GB free). It filled up once and crashed the local database (it recovered by itself). The dev server's cache in `.next/dev` grows to about 800 MB; delete it while the dev server is stopped. `docker image prune` and `npm cache clean --force` will free space.
- **B3**: the `gh` token lacks the `workflow` scope. Run `gh auth refresh -s workflow`, then move the CI file into `.github/workflows/`.

**Local note.** This machine's network adds a DNS search domain that never answers. That made the local Supabase gateway wait 4 s on many requests, so tests were slow and flaky. `scripts/fix-local-dns.sh` fixes it inside the local container (and keeps the auth email templates served). Run it again after `npx supabase start` (D37). It does not affect hosted Supabase.

## Resources created

- The private GitHub repo `KirollosTadros/physio-store`, branch `overnight-build`. The default branch `main` holds only the initial commit.
- Local Docker containers named `supabase_*_physio-store`.
- Nothing else: no cloud projects, no deployments, no domains, nothing paid. The Salary Bucket folder was only checked for file names and was not changed.

## How to run

See `README.md`. In short:

```bash
npx supabase start
npm run db:reset && npm run demo:seed
npm run dev
```

Then open http://localhost:3000. Sign in as `admin@physio-store.test` / `Demo-admin-2026!` and get the 2FA code with `npm run demo:code`. Emails: run `npm run jobs:emails`, then open http://127.0.0.1:54324.

## Preview link

None (B1). To make one, add a Supabase access token and a Vercel token, create a `physio-store` Supabase project, run `npx supabase link` and `npx supabase db push`, then set the env values from README.md in Vercel and deploy a preview (not production).

## Screenshots

Screenshots are in `screenshots/` (git-ignored, local only). Each round covers 360, 768 and 1440 px in Arabic and English unless noted.

| Rounds | Pages |
|---|---|
| `design-r1..r3` | Home, product and quote pages (steps 2–3) |
| `m3-r1..r5`, `m3-admin-r1..r5` | Catalogue pages; product admin |
| `m4-r1..r3` | Cart, checkout, account, orders |
| `theme-r1..r2` | The navy theme across the site |
| `digits-r1` | Main pages after the switch to Arabic digits (360 and 1440 px) |
| `m5-r1..r4` | Admin dashboard, orders, order and quote editor (including a substitute), providers, delivery fees, users, settings, audit log |

Screenshot fixes in the last round:
- Admin tables widened the page on phones; fixed.
- Quote versions are now stacked on phones.
- The audit log now shows short IDs and translated filters.
- The Arabic settings text had numbers in the wrong order; fixed.

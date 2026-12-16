# PhysioStore

A bilingual (Arabic first, English) physiotherapy equipment store for Egypt. Customers browse price ranges and send an order request. Staff confirm the price with a quote. The customer accepts, and staff deliver and collect cash.

Stack: Next.js 16 (App Router), TypeScript, Tailwind 4, next-intl, Supabase (Postgres, Auth, Storage, RLS), Vitest and Playwright.

## Run it locally

Needs Node 20 or newer, Docker, and about 3 GB of free disk.

```bash
npm install
npx supabase start            # local Postgres, Auth, Storage, Mailpit
./scripts/fix-local-dns.sh    # only if local requests take ~4 s (see DECISIONS D37)
cp .env.example .env.local    # fill it in from `npx supabase status` (see below)
npm run db:reset              # migrations and the sample catalogue
npm run demo:seed             # demo accounts, orders and 2FA for admin and staff
npm run dev                   # http://localhost:3000 (redirects to /ar)
```

`.env.local`:

| Name | Local value |
|---|---|
| `NEXT_PUBLIC_SITE_URL` | `http://localhost:3000` |
| `NEXT_PUBLIC_SUPABASE_URL` | `API_URL` from `npx supabase status` |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | `PUBLISHABLE_KEY` from `npx supabase status` |
| `SUPABASE_SECRET_KEY` | `SECRET_KEY` from `npx supabase status` (server only, never commit it) |
| `MAILPIT_URL` | `http://127.0.0.1:54324`. Order emails appear there |
| `CRON_SECRET` | any long random string |
| `NEXT_PUBLIC_WHATSAPP_NUMBER` | for example `201000000000` |
| `EMAIL_API_KEY`, `EMAIL_FROM` | leave empty locally; a Resend key sends real mail, to test addresses only unless `EMAIL_TEST_ONLY=false` |

### Demo accounts

| Role | Email | Password |
|---|---|---|
| Customer | `customer@physio-store.test` | `Demo-customer-2026!` |
| Customer B | `customer.b@physio-store.test` | `Demo-customer-b-2026!` |
| Staff | `staff@physio-store.test` | `Demo-staff-2026!` |
| Admin | `admin@physio-store.test` | `Demo-admin-2026!` |

Staff and admins need a 2FA code. `npm run demo:code` prints the current one. The admin is at `/ar/admin` or `/en/admin`.

### Emails

Order emails are queued in the database. Run `npm run jobs:emails` to send the queue once, or `npm run jobs:emails -- --watch` to keep sending, then open Mailpit at http://127.0.0.1:54324.

## Checks

```bash
npm run lint
npm run typecheck
npm test                      # Vitest: unit, database/RLS and API tests (needs local Supabase)
npm run test:e2e              # Playwright; needs `npm run dev` running on port 3000
npm run build
node scripts/screenshots.mjs <round> [name-regex] [--widths=360,768,1440]
```

Tests create their own users and delete what they created.

## Where things are

- `supabase/migrations/`: schema, RLS, business rules (orders, quotes, statuses, audit) as SQL functions
- `src/app/[locale]/`: pages (`(shop)` for customers, `admin` for staff)
- `src/app/api/v1/`: the API used by the pages and, later, the mobile apps
- `src/lib/server/`: server-side helpers per area
- `messages/ar.json`, `messages/en.json`: all text
- `DECISIONS.md`, `BLOCKERS.md`, `PROGRESS.md`, `MORNING_REPORT.md`: the overnight build log

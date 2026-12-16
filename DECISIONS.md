# Decisions made overnight (for review)

Each item is a choice I made without being able to ask. Change any of them freely.

| # | Area | Decision | Why |
|---|---|---|---|
| D1 | Credentials | The credentials path in the brief (`/path/to/salary-bucket`) does not exist. I did not search other folders for secrets. `~/SalaryBucket` holds no Supabase access token, hosting token or `.env`. So: **local Supabase** only, no cloud project, no preview deployment. | The brief says to use local Supabase if a project cannot be created. |
| D2 | Framework | Next.js 16.5 (latest from `create-next-app`), React 19, Tailwind 4, TypeScript. | Brief stack. |
| D3 | Rendering | `cacheComponents` turned **off** (it is on by default in Next 16.5). | Most pages read the auth cookie; Cache Components would require Suspense boundaries around every session read and is easy to get wrong overnight. Can be enabled later. |
| D4 | Default language | `/` redirects to `/ar` (Arabic is the default locale; Egypt market). Browser `Accept-Language` still picks English for English browsers. | Section 1 targets Egypt. |
| D5 | Enforcement layer | Business rules (orders, quotes, accept/decline, cancel, status changes, payments, roles) are **PostgreSQL `SECURITY DEFINER` functions** that check the caller's role themselves. `/api/v1` validates input with Zod and calls them as the signed-in user. | The publishable key is public, so customers can call Supabase directly; RLS + checked functions are the only real security. Mobile apps get identical rules. |
| D6 | Staff 2FA | `is_staff()` / `is_admin()` in the database return true only when the session is `aal2` (TOTP completed), controlled by the `staff_mfa_required` setting (default **true**). | Security rule 6 enforced server-side, not just in the UI. |
| D7 | Account deletion | `orders.user_id` is nullable with `on delete set null`, so a customer can delete their account while the business keeps the order (with its address snapshot). | ACC-7 versus record keeping. |
| D8 | Sample catalogue | Brands (Kinetra, Medora, Lumora, Ortholine, Vitalis Rehab, Thermacore), products, prices and providers are **fictional**. Images are generated SVG illustrations (`scripts/generate-sample-images.mjs`), not photos. | No licensed photos were available; avoids implying real brands' prices. |
| D9 | Digits | Western digits 0–9 in both languages ([Confirm] item). | Spec suggestion. |
| D10 | Quote expiry | Default 48 hours, stored in `settings.quote_default_hours` ([Confirm]). | Spec suggestion. |
| D11 | Payment | Cash on delivery only; staff record cash received (`record_cash_payment`). | Spec v1. |
| D12 | Search | Category names are included in each product's search text, so `اجهزه` finds products in "أجهزة TENS و EMS" (acceptance test 11). Typos tolerated with `pg_trgm` word similarity ≥ 0.45. | SRC-1..4. |
| D13 | Extra error code | `QUOTE_REPLACED` (409) when accepting a replaced quote version. | Clearer than `INVALID_STATUS`. |
| D14 | Account deletion | `DELETE /api/v1/me` needs the body `{"confirm": true}`. It is refused (409 `ACTIVE_ORDERS`) while an order is accepted, preparing or shipped. Open requests are cancelled and open quotes declined first, so staff do not work on them. The last admin cannot delete their account. | ACC-7 without losing in-progress deliveries. |
| D15 | Addresses | Up to 10 per customer. The first is the default automatically; setting a new default unsets the old one, and deleting the default promotes the newest remaining address. Enforced by database triggers. | ACC-6; avoids a race between two writes. |
| D16 | GitHub | Created the **private** repo `KirollosTadros/physio-store` and pushed `overnight-build` only. No `main` branch was pushed and nothing was deployed. | Brief allows a private repo. |
| D17 | Product save | One database function (`admin_save_product`) saves the product with its images, categories, body parts and providers in one transaction, and re-checks the publish rules at the end. A failed publish saves nothing. `PATCH /admin/products/{id}` merges the sent fields onto the stored product. | No half-saved products; mobile clients can send partial updates safely. |
| D18 | Removing | Products are archived, never deleted (restore returns a draft). Categories are hidden (`is_active`), not deleted; brands have no delete. | CAT-7, PRD-6; old orders keep their data. |
| D19 | Description formatting | "Basic formatting" = plain text with blank-line paragraphs and "- " bullet lines. No HTML is stored or rendered. | Safe against script injection; easy on a phone. |
| D20 | Images | Uploaded as-is (JPG/PNG/WebP, max 5 MB, max 8) to the public `product-images` bucket through a signed upload URL; Next.js resizes on delivery. No client-side compression yet. Locally, `images.dangerouslyAllowLocalIP` is enabled **only** when Supabase runs on 127.0.0.1/localhost. | Simple and reliable; production keeps Next's default protection. |
| D21 | Admin area | `/admin` needs staff or admin with two-factor; customers get a 404 there. Products, categories and brands pages are admin-only (staff see "Admins only"); the database refuses staff writes regardless. | Permission matrix; security rule 1. |
| D22 | Test data | Tests run against the local database and delete what they created afterwards (`tests/global-setup.ts`). | Keeps the demo data clean for screenshots. |

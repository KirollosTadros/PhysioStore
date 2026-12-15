-- PhysioStore core schema
-- Money is stored as whole piasters (EGP 1 = 100). Times are timestamptz (UTC).

create extension if not exists pg_trgm with schema extensions;

-- ---------------------------------------------------------------------------
-- Types
-- ---------------------------------------------------------------------------
create type public.user_role as enum ('customer', 'staff', 'admin');
create type public.product_status as enum ('draft', 'published', 'archived');
create type public.product_availability as enum ('available', 'on_request', 'unavailable');
create type public.order_status as enum (
  'requested', 'checking', 'quoted', 'accepted', 'preparing', 'shipped',
  'delivered', 'unavailable', 'declined', 'expired', 'cancelled'
);
create type public.payment_status as enum ('unpaid', 'pending', 'paid', 'failed', 'refunded');
create type public.quote_status as enum ('active', 'replaced', 'accepted', 'declined', 'expired');
create type public.app_language as enum ('ar', 'en');

-- ---------------------------------------------------------------------------
-- Text normalisation for search (SRC-4): Arabic letter variants, diacritics,
-- tatweel, case. Used both when indexing and when querying.
-- ---------------------------------------------------------------------------
create or replace function public.normalize_search(input text)
returns text
language sql
immutable
parallel safe
set search_path = ''
as $$
  select trim(regexp_replace(
    translate(
      regexp_replace(lower(coalesce(input, '')), '[ً-ٰٟـ]', '', 'g'),
      'أإآٱةى',
      'ااااهي'
    ),
    '\s+', ' ', 'g'
  ));
$$;
-- translate maps character-by-character: أ إ آ ٱ -> ا, ة -> ه, ى -> ي.
-- The 'to' string is four alefs, then ه, then ي: six characters for six.

-- ---------------------------------------------------------------------------
-- Profiles and roles
-- ---------------------------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text check (char_length(full_name) <= 120),
  phone text check (phone is null or phone ~ '^\+201[0125][0-9]{8}$'),
  language public.app_language not null default 'ar',
  role public.user_role not null default 'customer',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Role helpers. SECURITY DEFINER so they can read profiles regardless of RLS,
-- and so policies can call them without recursion.
create or replace function public.current_app_role()
returns public.user_role
language sql
stable
security definer
set search_path = ''
as $$
  select role from public.profiles where id = (select auth.uid());
$$;

create table public.settings (
  key text primary key,
  value jsonb not null,
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users (id) on delete set null
);

create or replace function public.setting(p_key text)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select value from public.settings where key = p_key;
$$;

-- Staff and admins must have completed two-factor login (aal2) to use their
-- privileges, unless the staff_mfa_required setting is false.
create or replace function public.has_staff_mfa()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((select auth.jwt()) ->> 'aal', 'aal1') = 'aal2'
      or coalesce((public.setting('staff_mfa_required'))::boolean, true) = false;
$$;

create or replace function public.is_staff()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(public.current_app_role() in ('staff', 'admin'), false) and public.has_staff_mfa();
$$;

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(public.current_app_role() = 'admin', false) and public.has_staff_mfa();
$$;

-- ---------------------------------------------------------------------------
-- Locations and addresses
-- ---------------------------------------------------------------------------
create table public.governorates (
  id smallint generated always as identity primary key,
  slug text not null unique,
  name_ar text not null,
  name_en text not null,
  delivery_fee integer not null default 0 check (delivery_fee >= 0),
  is_active boolean not null default true,
  sort_order integer not null default 0
);

create table public.addresses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  recipient_name text check (char_length(recipient_name) <= 120),
  governorate_id smallint not null references public.governorates (id),
  city text not null check (char_length(city) between 1 and 120),
  street text not null check (char_length(street) between 1 and 200),
  building text not null check (char_length(building) between 1 and 60),
  floor text check (char_length(floor) <= 30),
  apartment text check (char_length(apartment) <= 30),
  landmark text check (char_length(landmark) <= 200),
  is_default boolean not null default false,
  created_at timestamptz not null default now()
);
create index addresses_user_idx on public.addresses (user_id);
create unique index addresses_one_default on public.addresses (user_id) where is_default;

-- ---------------------------------------------------------------------------
-- Catalogue
-- ---------------------------------------------------------------------------
create table public.categories (
  id uuid primary key default gen_random_uuid(),
  parent_id uuid references public.categories (id) on delete restrict,
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name_ar text not null,
  name_en text not null,
  description_ar text,
  description_en text,
  image_path text,
  sort_order integer not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);
create index categories_parent_idx on public.categories (parent_id);

-- CAT-1: two levels only.
create or replace function public.categories_two_levels()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.parent_id is not null then
    if new.parent_id = new.id then
      raise exception 'A category cannot be its own parent' using errcode = '23514';
    end if;
    if exists (select 1 from public.categories where id = new.parent_id and parent_id is not null) then
      raise exception 'Categories can only be two levels deep' using errcode = '23514';
    end if;
    if exists (select 1 from public.categories where parent_id = new.id) then
      raise exception 'A category with subcategories cannot become a subcategory' using errcode = '23514';
    end if;
  end if;
  return new;
end;
$$;
create trigger categories_two_levels before insert or update on public.categories
  for each row execute function public.categories_two_levels();

create table public.brands (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  logo_path text,
  created_at timestamptz not null default now()
);

create table public.body_parts (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name_ar text not null,
  name_en text not null,
  sort_order integer not null default 0
);

create table public.products (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  sku text unique,
  model_number text,
  brand_id uuid references public.brands (id) on delete set null,
  name_ar text not null default '',
  name_en text not null default '',
  short_ar text not null default '',
  short_en text not null default '',
  description_ar text not null default '',
  description_en text not null default '',
  price_min integer,
  price_max integer,
  warranty_months integer check (warranty_months is null or warranty_months between 0 and 240),
  specs jsonb not null default '[]'::jsonb,
  availability public.product_availability not null default 'available',
  status public.product_status not null default 'draft',
  is_featured boolean not null default false,
  search_text text not null default '',
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint products_price_min_positive check (price_min is null or price_min > 0),
  constraint products_price_range check (price_max is null or price_min is null or price_max >= price_min),
  constraint products_specs_array check (jsonb_typeof(specs) = 'array')
);
create index products_status_idx on public.products (status);
create index products_brand_idx on public.products (brand_id);
create index products_search_trgm on public.products using gin (search_text extensions.gin_trgm_ops);

create table public.product_images (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products (id) on delete cascade,
  path text not null,
  alt_ar text,
  alt_en text,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);
create index product_images_product_idx on public.product_images (product_id, sort_order);

create table public.product_categories (
  product_id uuid not null references public.products (id) on delete cascade,
  category_id uuid not null references public.categories (id) on delete restrict,
  primary key (product_id, category_id)
);
create index product_categories_category_idx on public.product_categories (category_id);

create table public.product_body_parts (
  product_id uuid not null references public.products (id) on delete cascade,
  body_part_id uuid not null references public.body_parts (id) on delete restrict,
  primary key (product_id, body_part_id)
);
create index product_body_parts_part_idx on public.product_body_parts (body_part_id);

-- Private: provider and cost data lives in separate tables (security rule 3).
create table public.providers (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  contact_name text,
  phone text,
  notes text,
  created_at timestamptz not null default now()
);

create table public.product_providers (
  product_id uuid not null references public.products (id) on delete cascade,
  provider_id uuid not null references public.providers (id) on delete cascade,
  last_cost integer check (last_cost is null or last_cost >= 0),
  checked_at timestamptz,
  is_preferred boolean not null default false,
  primary key (product_id, provider_id)
);

-- ---------------------------------------------------------------------------
-- Orders and quotes
-- ---------------------------------------------------------------------------
create sequence public.order_number_seq start 1001;

create table public.orders (
  id uuid primary key default gen_random_uuid(),
  number text not null unique default ('PS-' || nextval('public.order_number_seq')),
  -- Nullable so a customer can delete their account while the business keeps the order record.
  user_id uuid references public.profiles (id) on delete set null,
  status public.order_status not null default 'requested',
  payment_method text not null default 'cash_on_delivery',
  payment_status public.payment_status not null default 'unpaid',
  address_snapshot jsonb not null,
  contact_snapshot jsonb not null default '{}'::jsonb,
  estimate_min integer not null check (estimate_min >= 0),
  estimate_max integer not null check (estimate_max >= estimate_min),
  customer_note text check (char_length(customer_note) <= 1000),
  cancel_reason text,
  idempotency_key text not null check (char_length(idempotency_key) between 8 and 100),
  language public.app_language not null default 'ar',
  status_changed_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, idempotency_key)
);
create index orders_user_idx on public.orders (user_id, created_at desc);
create index orders_status_idx on public.orders (status, created_at);

create table public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders (id) on delete cascade,
  product_id uuid references public.products (id) on delete set null,
  product_slug text,
  name_ar text not null,
  name_en text not null,
  image_path text,
  quantity integer not null check (quantity between 1 and 99),
  price_min integer not null check (price_min > 0),
  price_max integer not null check (price_max >= price_min),
  sort_order integer not null default 0
);
create index order_items_order_idx on public.order_items (order_id);

create table public.quotes (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders (id) on delete cascade,
  version integer not null check (version >= 1),
  status public.quote_status not null default 'active',
  subtotal integer not null check (subtotal >= 0),
  delivery_fee integer not null check (delivery_fee >= 0),
  total integer not null check (total >= 0),
  customer_note text check (char_length(customer_note) <= 1000),
  expires_at timestamptz not null,
  reminder_sent_at timestamptz,
  created_by uuid references auth.users (id) on delete set null,
  decided_at timestamptz,
  created_at timestamptz not null default now(),
  unique (order_id, version)
);
-- Only one active quote per order.
create unique index quotes_one_active on public.quotes (order_id) where status = 'active';
create index quotes_active_expiry_idx on public.quotes (expires_at) where status = 'active';

create table public.quote_items (
  id uuid primary key default gen_random_uuid(),
  quote_id uuid not null references public.quotes (id) on delete cascade,
  order_item_id uuid references public.order_items (id) on delete set null,
  product_id uuid references public.products (id) on delete set null,
  name_ar text not null,
  name_en text not null,
  quantity integer not null check (quantity between 1 and 99),
  unit_price integer check (unit_price is null or unit_price > 0),
  estimate_min integer,
  estimate_max integer,
  is_available boolean not null default true,
  is_substitute boolean not null default false,
  is_above_range boolean not null default false,
  sort_order integer not null default 0,
  constraint quote_items_price_when_available check (not is_available or unit_price is not null)
);
create index quote_items_quote_idx on public.quote_items (quote_id);
create index quote_items_product_idx on public.quote_items (product_id);

create table public.quote_costs (
  quote_item_id uuid primary key references public.quote_items (id) on delete cascade,
  provider_id uuid references public.providers (id) on delete set null,
  unit_cost integer check (unit_cost is null or unit_cost >= 0)
);

create table public.order_notes (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders (id) on delete cascade,
  author_id uuid references auth.users (id) on delete set null,
  note text not null check (char_length(note) between 1 and 2000),
  created_at timestamptz not null default now()
);
create index order_notes_order_idx on public.order_notes (order_id, created_at);

create table public.order_events (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders (id) on delete cascade,
  from_status public.order_status,
  to_status public.order_status not null,
  actor_id uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now()
);
create index order_events_order_idx on public.order_events (order_id, created_at);

create table public.payments (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders (id) on delete cascade,
  quote_id uuid references public.quotes (id) on delete set null,
  method text not null,
  amount integer not null check (amount >= 0),
  status public.payment_status not null,
  provider_reference text,
  recorded_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now()
);
create index payments_order_idx on public.payments (order_id);

create table public.email_outbox (
  id uuid primary key default gen_random_uuid(),
  type text not null,
  recipient text not null,
  language public.app_language not null default 'ar',
  data jsonb not null default '{}'::jsonb,
  status text not null default 'pending' check (status in ('pending', 'sending', 'sent', 'failed')),
  attempts integer not null default 0,
  last_error text,
  send_after timestamptz not null default now(),
  sent_at timestamptz,
  created_at timestamptz not null default now()
);
create index email_outbox_pending_idx on public.email_outbox (send_after) where status in ('pending', 'failed');

create table public.audit_log (
  id bigint generated always as identity primary key,
  actor_id uuid references auth.users (id) on delete set null,
  action text not null,
  entity text not null,
  entity_id text,
  before jsonb,
  after jsonb,
  created_at timestamptz not null default now()
);
create index audit_log_created_idx on public.audit_log (created_at desc);

-- updated_at maintenance
create or replace function public.touch_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;
create trigger profiles_touch before update on public.profiles for each row execute function public.touch_updated_at();
create trigger products_touch before update on public.products for each row execute function public.touch_updated_at();
create trigger orders_touch before update on public.orders for each row execute function public.touch_updated_at();

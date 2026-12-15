-- Row Level Security: enabled on every public table (security rule 2).
-- Writes to orders, quotes, payments, events and the outbox happen only
-- through SECURITY DEFINER functions that check permissions themselves.

alter table public.profiles enable row level security;
alter table public.settings enable row level security;
alter table public.governorates enable row level security;
alter table public.addresses enable row level security;
alter table public.categories enable row level security;
alter table public.brands enable row level security;
alter table public.body_parts enable row level security;
alter table public.products enable row level security;
alter table public.product_images enable row level security;
alter table public.product_categories enable row level security;
alter table public.product_body_parts enable row level security;
alter table public.providers enable row level security;
alter table public.product_providers enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;
alter table public.quotes enable row level security;
alter table public.quote_items enable row level security;
alter table public.quote_costs enable row level security;
alter table public.order_notes enable row level security;
alter table public.order_events enable row level security;
alter table public.payments enable row level security;
alter table public.email_outbox enable row level security;
alter table public.audit_log enable row level security;

-- Default deny for anon on private tables: revoke table privileges outright,
-- so a missing policy can never expose them.
revoke all on public.providers, public.product_providers, public.quote_costs,
  public.order_notes, public.email_outbox, public.audit_log, public.settings
  from anon;
revoke all on public.email_outbox from authenticated;
revoke all on sequence public.order_number_seq from anon, authenticated;

-- profiles ------------------------------------------------------------------
create policy profiles_select_own on public.profiles for select to authenticated
  using (id = (select auth.uid()) or (select public.is_staff()));
create policy profiles_update_own on public.profiles for update to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));
-- Role changes go through set_user_role(); a trigger blocks direct changes.

-- settings ------------------------------------------------------------------
create policy settings_staff_read on public.settings for select to authenticated
  using ((select public.is_staff()));
create policy settings_admin_write on public.settings for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

-- governorates --------------------------------------------------------------
create policy governorates_public_read on public.governorates for select to anon, authenticated
  using (is_active or (select public.is_staff()));
create policy governorates_admin_write on public.governorates for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

-- addresses -----------------------------------------------------------------
create policy addresses_own_select on public.addresses for select to authenticated
  using (user_id = (select auth.uid()) or (select public.is_staff()));
create policy addresses_own_insert on public.addresses for insert to authenticated
  with check (user_id = (select auth.uid()));
create policy addresses_own_update on public.addresses for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy addresses_own_delete on public.addresses for delete to authenticated
  using (user_id = (select auth.uid()));

-- catalogue reference tables ------------------------------------------------
create policy categories_public_read on public.categories for select to anon, authenticated
  using (is_active or (select public.is_staff()));
create policy categories_admin_write on public.categories for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

create policy brands_public_read on public.brands for select to anon, authenticated using (true);
create policy brands_admin_write on public.brands for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

create policy body_parts_public_read on public.body_parts for select to anon, authenticated using (true);
create policy body_parts_admin_write on public.body_parts for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

-- products (drafts and archived products are hidden from customers) --------
create policy products_public_read on public.products for select to anon, authenticated
  using (status = 'published' or (select public.is_staff()));
create policy products_admin_write on public.products for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

create policy product_images_read on public.product_images for select to anon, authenticated
  using (exists (select 1 from public.products p where p.id = product_id
                 and (p.status = 'published' or (select public.is_staff()))));
create policy product_images_admin_write on public.product_images for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

create policy product_categories_read on public.product_categories for select to anon, authenticated
  using (exists (select 1 from public.products p where p.id = product_id
                 and (p.status = 'published' or (select public.is_staff()))));
create policy product_categories_admin_write on public.product_categories for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

create policy product_body_parts_read on public.product_body_parts for select to anon, authenticated
  using (exists (select 1 from public.products p where p.id = product_id
                 and (p.status = 'published' or (select public.is_staff()))));
create policy product_body_parts_admin_write on public.product_body_parts for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

-- private provider data: staff read, admin write ----------------------------
create policy providers_staff_read on public.providers for select to authenticated
  using ((select public.is_staff()));
create policy providers_admin_write on public.providers for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

create policy product_providers_staff_read on public.product_providers for select to authenticated
  using ((select public.is_staff()));
create policy product_providers_admin_write on public.product_providers for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

create policy quote_costs_staff_read on public.quote_costs for select to authenticated
  using ((select public.is_staff()));

create policy order_notes_staff_read on public.order_notes for select to authenticated
  using ((select public.is_staff()));

-- orders and their children: owner or staff may read ------------------------
create policy orders_read on public.orders for select to authenticated
  using (user_id = (select auth.uid()) or (select public.is_staff()));

create policy order_items_read on public.order_items for select to authenticated
  using (exists (select 1 from public.orders o where o.id = order_id
                 and (o.user_id = (select auth.uid()) or (select public.is_staff()))));

create policy quotes_read on public.quotes for select to authenticated
  using (exists (select 1 from public.orders o where o.id = order_id
                 and (o.user_id = (select auth.uid()) or (select public.is_staff()))));

create policy quote_items_read on public.quote_items for select to authenticated
  using (exists (select 1 from public.quotes q join public.orders o on o.id = q.order_id
                 where q.id = quote_id
                 and (o.user_id = (select auth.uid()) or (select public.is_staff()))));

create policy order_events_read on public.order_events for select to authenticated
  using (exists (select 1 from public.orders o where o.id = order_id
                 and (o.user_id = (select auth.uid()) or (select public.is_staff()))));

create policy payments_read on public.payments for select to authenticated
  using (exists (select 1 from public.orders o where o.id = order_id
                 and (o.user_id = (select auth.uid()) or (select public.is_staff()))));

-- audit log: admin only -----------------------------------------------------
create policy audit_log_admin_read on public.audit_log for select to authenticated
  using ((select public.is_admin()));

-- Column-level hardening: customers can update only these profile columns.
revoke update on public.profiles from authenticated;
grant update (full_name, phone, language) on public.profiles to authenticated;

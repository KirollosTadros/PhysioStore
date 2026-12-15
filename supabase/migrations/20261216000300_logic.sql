-- Business rules. Every function that changes orders or quotes checks the
-- caller's permissions itself, because customers can call these functions
-- directly with the public key. Errors are raised with the API error code as
-- the message (for example 'QUOTE_EXPIRED') so the API can map them.

-- ---------------------------------------------------------------------------
-- Helpers
-- ---------------------------------------------------------------------------
create or replace function public.app_error(p_code text, p_detail text default null)
returns void
language plpgsql
set search_path = ''
as $$
begin
  raise exception using message = p_code, detail = coalesce(p_detail, p_code), errcode = 'P0001';
end;
$$;

create or replace function public.enqueue_email(p_type text, p_recipient text, p_language public.app_language, p_data jsonb)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.email_outbox (type, recipient, language, data)
  select p_type, p_recipient, coalesce(p_language, 'ar'), coalesce(p_data, '{}'::jsonb)
  where p_recipient is not null and p_recipient <> '';
$$;

create or replace function public.user_email(p_user_id uuid)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select email from auth.users where id = p_user_id;
$$;

create or replace function public.staff_email()
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(public.setting('staff_email') #>> '{}', 'staff@physio-store.test');
$$;

-- Email payload for an order, used by several notifications.
create or replace function public.order_email_data(p_order_id uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'orderId', o.id,
    'number', o.number,
    'status', o.status,
    'estimateMin', o.estimate_min,
    'estimateMax', o.estimate_max,
    'customerName', p.full_name,
    'items', coalesce((
      select jsonb_agg(jsonb_build_object('nameAr', i.name_ar, 'nameEn', i.name_en,
               'quantity', i.quantity, 'priceMin', i.price_min, 'priceMax', i.price_max)
             order by i.sort_order)
      from public.order_items i where i.order_id = o.id), '[]'::jsonb)
  )
  from public.orders o left join public.profiles p on p.id = o.user_id
  where o.id = p_order_id;
$$;

-- ---------------------------------------------------------------------------
-- New users get a profile
-- ---------------------------------------------------------------------------
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_lang text := new.raw_user_meta_data ->> 'language';
begin
  insert into public.profiles (id, full_name, language)
  values (
    new.id,
    nullif(left(coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name', ''), 120), ''),
    case when v_lang in ('ar', 'en') then v_lang::public.app_language else 'ar' end
  )
  on conflict (id) do nothing;
  return new;
end;
$$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- The last admin cannot be removed.
create or replace function public.protect_last_admin()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if old.role = 'admin' and (tg_op = 'DELETE' or new.role <> 'admin') then
    if (select count(*) from public.profiles where role = 'admin') <= 1 then
      perform public.app_error('LAST_ADMIN', 'The last remaining admin cannot be demoted or deleted.');
    end if;
  end if;
  return case when tg_op = 'DELETE' then old else new end;
end;
$$;
create trigger profiles_protect_last_admin before update of role or delete on public.profiles
  for each row execute function public.protect_last_admin();

create or replace function public.set_user_role(p_user_id uuid, p_role public.user_role)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_old public.user_role;
begin
  if not public.is_admin() then
    perform public.app_error('FORBIDDEN');
  end if;
  select role into v_old from public.profiles where id = p_user_id for update;
  if not found then
    perform public.app_error('NOT_FOUND');
  end if;
  if v_old = p_role then
    return;
  end if;
  update public.profiles set role = p_role where id = p_user_id;
  insert into public.audit_log (actor_id, action, entity, entity_id, before, after)
  values (auth.uid(), 'user.role_changed', 'profile', p_user_id::text,
          jsonb_build_object('role', v_old), jsonb_build_object('role', p_role));
end;
$$;

-- ---------------------------------------------------------------------------
-- Products: search text, publish rules, price audit
-- ---------------------------------------------------------------------------
create or replace function public.product_missing_fields(p public.products)
returns text[]
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_missing text[] := '{}';
begin
  if coalesce(trim(p.name_ar), '') = '' then v_missing := v_missing || 'name_ar'; end if;
  if coalesce(trim(p.name_en), '') = '' then v_missing := v_missing || 'name_en'; end if;
  if coalesce(trim(p.short_ar), '') = '' then v_missing := v_missing || 'short_ar'; end if;
  if coalesce(trim(p.short_en), '') = '' then v_missing := v_missing || 'short_en'; end if;
  if coalesce(trim(p.description_ar), '') = '' then v_missing := v_missing || 'description_ar'; end if;
  if coalesce(trim(p.description_en), '') = '' then v_missing := v_missing || 'description_en'; end if;
  if p.price_min is null then v_missing := v_missing || 'price_min'; end if;
  if p.price_max is null then v_missing := v_missing || 'price_max'; end if;
  if not exists (select 1 from public.product_images where product_id = p.id) then
    v_missing := v_missing || 'images';
  end if;
  if not exists (select 1 from public.product_categories where product_id = p.id) then
    v_missing := v_missing || 'categories';
  end if;
  return v_missing;
end;
$$;

create or replace function public.products_before_write()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_brand text;
  v_missing text[];
begin
  select name into v_brand from public.brands where id = new.brand_id;
  new.search_text := public.normalize_search(concat_ws(' ', new.name_ar, new.name_en, v_brand, new.model_number, new.sku));

  if new.status = 'published' then
    v_missing := public.product_missing_fields(new);
    if array_length(v_missing, 1) > 0 then
      perform public.app_error('PRODUCT_INCOMPLETE', array_to_string(v_missing, ','));
    end if;
    if new.published_at is null then
      new.published_at := now();
    end if;
  end if;
  return new;
end;
$$;
create trigger products_before_write before insert or update on public.products
  for each row execute function public.products_before_write();

create or replace function public.products_audit_price()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if old.price_min is distinct from new.price_min or old.price_max is distinct from new.price_max then
    insert into public.audit_log (actor_id, action, entity, entity_id, before, after)
    values (auth.uid(), 'product.price_changed', 'product', new.id::text,
            jsonb_build_object('price_min', old.price_min, 'price_max', old.price_max),
            jsonb_build_object('price_min', new.price_min, 'price_max', new.price_max));
  end if;
  if old.status is distinct from new.status then
    insert into public.audit_log (actor_id, action, entity, entity_id, before, after)
    values (auth.uid(), 'product.status_changed', 'product', new.id::text,
            jsonb_build_object('status', old.status), jsonb_build_object('status', new.status));
  end if;
  return new;
end;
$$;
create trigger products_audit_price after update on public.products
  for each row execute function public.products_audit_price();

-- Brand rename refreshes the search text of its products.
create or replace function public.brands_refresh_search()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if old.name is distinct from new.name then
    update public.products set search_text = search_text where brand_id = new.id;
  end if;
  return new;
end;
$$;
create trigger brands_refresh_search after update on public.brands
  for each row execute function public.brands_refresh_search();

-- ---------------------------------------------------------------------------
-- Order status machine (section 4). Enforced for every write path.
-- ---------------------------------------------------------------------------
create or replace function public.order_transition_allowed(p_from public.order_status, p_to public.order_status)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select (p_from, p_to) in (
    ('requested'::public.order_status, 'checking'::public.order_status),
    ('requested', 'cancelled'),
    ('checking', 'quoted'),
    ('checking', 'unavailable'),
    ('checking', 'cancelled'),
    ('quoted', 'accepted'),
    ('quoted', 'declined'),
    ('quoted', 'expired'),
    ('expired', 'checking'),
    ('accepted', 'preparing'),
    ('accepted', 'cancelled'),
    ('preparing', 'shipped'),
    ('preparing', 'cancelled'),
    ('shipped', 'delivered')
  );
$$;

create or replace function public.orders_status_guard()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    if new.status <> 'requested' then
      perform public.app_error('INVALID_STATUS', 'New orders start as requested.');
    end if;
    return new;
  end if;
  if old.status is distinct from new.status then
    if not public.order_transition_allowed(old.status, new.status) then
      perform public.app_error('INVALID_STATUS', format('Cannot move an order from %s to %s.', old.status, new.status));
    end if;
    new.status_changed_at := now();
  end if;
  return new;
end;
$$;
create trigger orders_status_guard before insert or update on public.orders
  for each row execute function public.orders_status_guard();

create or replace function public.orders_record_event()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    insert into public.order_events (order_id, from_status, to_status, actor_id)
    values (new.id, null, new.status, auth.uid());
  elsif old.status is distinct from new.status then
    insert into public.order_events (order_id, from_status, to_status, actor_id)
    values (new.id, old.status, new.status, auth.uid());
    insert into public.audit_log (actor_id, action, entity, entity_id, before, after)
    values (auth.uid(), 'order.status_changed', 'order', new.id::text,
            jsonb_build_object('status', old.status), jsonb_build_object('status', new.status));
  end if;
  return new;
end;
$$;
create trigger orders_record_event after insert or update on public.orders
  for each row execute function public.orders_record_event();

-- ---------------------------------------------------------------------------
-- Customer: create an order request (ORD-5, ORD-6, ORD-7)
-- ---------------------------------------------------------------------------
create or replace function public.create_order(
  p_address_id uuid,
  p_items jsonb,
  p_customer_note text,
  p_idempotency_key text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_profile public.profiles;
  v_existing public.orders;
  v_address record;
  v_order_id uuid;
  v_min bigint := 0;
  v_max bigint := 0;
  v_item record;
  v_count int;
  v_sort int := 0;
begin
  if v_uid is null then
    perform public.app_error('UNAUTHENTICATED');
  end if;
  if p_idempotency_key is null or char_length(p_idempotency_key) not between 8 and 100 then
    perform public.app_error('VALIDATION_ERROR', 'idempotencyKey');
  end if;

  -- Same key again: return the order already created (double click, retry).
  select * into v_existing from public.orders where user_id = v_uid and idempotency_key = p_idempotency_key;
  if found then
    return jsonb_build_object('id', v_existing.id, 'number', v_existing.number, 'status', v_existing.status,
      'estimateMin', v_existing.estimate_min, 'estimateMax', v_existing.estimate_max, 'created', false);
  end if;

  if not exists (select 1 from auth.users where id = v_uid and email_confirmed_at is not null) then
    perform public.app_error('EMAIL_NOT_VERIFIED');
  end if;
  select * into v_profile from public.profiles where id = v_uid;
  if v_profile.full_name is null or v_profile.phone is null then
    perform public.app_error('PROFILE_INCOMPLETE');
  end if;

  select a.*, g.name_ar as gov_ar, g.name_en as gov_en into v_address
  from public.addresses a join public.governorates g on g.id = a.governorate_id
  where a.id = p_address_id and a.user_id = v_uid;
  if not found then
    perform public.app_error('VALIDATION_ERROR', 'addressId');
  end if;

  if p_customer_note is not null and char_length(p_customer_note) > 1000 then
    perform public.app_error('VALIDATION_ERROR', 'customerNote');
  end if;
  if jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) not between 1 and 50 then
    perform public.app_error('VALIDATION_ERROR', 'items');
  end if;

  -- Validate and merge lines. Prices always come from the database.
  create temporary table if not exists pg_temp.order_lines (product_id uuid primary key, quantity int) on commit drop;
  truncate pg_temp.order_lines;
  begin
    insert into pg_temp.order_lines (product_id, quantity)
    select (e ->> 'productId')::uuid, sum((e ->> 'quantity')::int)
    from jsonb_array_elements(p_items) e
    group by 1;
  exception when others then
    perform public.app_error('VALIDATION_ERROR', 'items');
  end;
  if exists (select 1 from pg_temp.order_lines where product_id is null or quantity is null or quantity not between 1 and 99) then
    perform public.app_error('VALIDATION_ERROR', 'items.quantity');
  end if;

  select count(*) into v_count
  from pg_temp.order_lines l join public.products p on p.id = l.product_id
  where p.status = 'published' and p.availability <> 'unavailable'
    and p.price_min is not null and p.price_max is not null;
  if v_count <> (select count(*) from pg_temp.order_lines) then
    perform public.app_error('PRODUCT_UNAVAILABLE');
  end if;

  select sum(l.quantity::bigint * p.price_min), sum(l.quantity::bigint * p.price_max)
  into v_min, v_max
  from pg_temp.order_lines l join public.products p on p.id = l.product_id;

  insert into public.orders (user_id, address_snapshot, contact_snapshot, estimate_min, estimate_max,
                             customer_note, idempotency_key, language)
  values (
    v_uid,
    jsonb_build_object(
      'recipientName', coalesce(v_address.recipient_name, v_profile.full_name),
      'governorateId', v_address.governorate_id,
      'governorateAr', v_address.gov_ar, 'governorateEn', v_address.gov_en,
      'city', v_address.city, 'street', v_address.street, 'building', v_address.building,
      'floor', v_address.floor, 'apartment', v_address.apartment, 'landmark', v_address.landmark),
    jsonb_build_object('fullName', v_profile.full_name, 'phone', v_profile.phone, 'email', public.user_email(v_uid)),
    v_min, v_max, nullif(trim(p_customer_note), ''), p_idempotency_key, v_profile.language
  )
  on conflict (user_id, idempotency_key) do nothing
  returning id into v_order_id;

  if v_order_id is null then
    -- A concurrent request with the same key won the race.
    select * into v_existing from public.orders where user_id = v_uid and idempotency_key = p_idempotency_key;
    return jsonb_build_object('id', v_existing.id, 'number', v_existing.number, 'status', v_existing.status,
      'estimateMin', v_existing.estimate_min, 'estimateMax', v_existing.estimate_max, 'created', false);
  end if;

  for v_item in
    select p.id, p.slug, p.name_ar, p.name_en, p.price_min, p.price_max, l.quantity,
           (select path from public.product_images i where i.product_id = p.id order by sort_order limit 1) as image_path
    from pg_temp.order_lines l join public.products p on p.id = l.product_id
    order by p.name_en
  loop
    insert into public.order_items (order_id, product_id, product_slug, name_ar, name_en, image_path,
                                    quantity, price_min, price_max, sort_order)
    values (v_order_id, v_item.id, v_item.slug, v_item.name_ar, v_item.name_en, v_item.image_path,
            v_item.quantity, v_item.price_min, v_item.price_max, v_sort);
    v_sort := v_sort + 1;
  end loop;

  -- Emails are queued in the same transaction (section 7).
  perform public.enqueue_email('order_requested_customer', public.user_email(v_uid), v_profile.language,
                               public.order_email_data(v_order_id));
  perform public.enqueue_email('order_requested_staff', public.staff_email(), 'en',
                               public.order_email_data(v_order_id));

  return (select jsonb_build_object('id', o.id, 'number', o.number, 'status', o.status,
            'estimateMin', o.estimate_min, 'estimateMax', o.estimate_max, 'created', true)
          from public.orders o where o.id = v_order_id);
end;
$$;

-- ---------------------------------------------------------------------------
-- Cancel (permission matrix: owner or staff before a quote; admin after acceptance)
-- ---------------------------------------------------------------------------
create or replace function public.cancel_order(p_order_id uuid, p_reason text default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_order public.orders;
  v_is_owner boolean;
begin
  if auth.uid() is null then
    perform public.app_error('UNAUTHENTICATED');
  end if;
  select * into v_order from public.orders where id = p_order_id for update;
  v_is_owner := found and v_order.user_id = auth.uid();
  if not found or not (v_is_owner or public.is_staff()) then
    perform public.app_error('NOT_FOUND');
  end if;

  if v_order.status in ('requested', 'checking') then
    null; -- owner, staff and admin
  elsif v_order.status in ('accepted', 'preparing') and public.is_admin() then
    null;
  else
    perform public.app_error('INVALID_STATUS');
  end if;

  update public.orders
  set status = 'cancelled', cancel_reason = nullif(left(trim(coalesce(p_reason, '')), 500), '')
  where id = p_order_id;

  perform public.enqueue_email('order_cancelled', public.user_email(v_order.user_id), v_order.language,
    public.order_email_data(p_order_id) || jsonb_build_object('reason', p_reason));
  return jsonb_build_object('id', p_order_id, 'status', 'cancelled');
end;
$$;

-- ---------------------------------------------------------------------------
-- Staff: fulfilment and simple status moves
-- ---------------------------------------------------------------------------
create or replace function public.set_order_status(p_order_id uuid, p_status public.order_status)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_order public.orders;
begin
  if not public.is_staff() then
    perform public.app_error('FORBIDDEN');
  end if;
  -- Quotes, acceptance, declines, expiry and cancellation have their own functions.
  if p_status not in ('checking', 'unavailable', 'preparing', 'shipped', 'delivered') then
    perform public.app_error('INVALID_STATUS');
  end if;
  select * into v_order from public.orders where id = p_order_id for update;
  if not found then
    perform public.app_error('NOT_FOUND');
  end if;
  if not public.order_transition_allowed(v_order.status, p_status) then
    perform public.app_error('INVALID_STATUS', format('Cannot move an order from %s to %s.', v_order.status, p_status));
  end if;

  update public.orders set status = p_status where id = p_order_id;

  if p_status in ('unavailable', 'shipped', 'delivered') then
    perform public.enqueue_email('order_' || p_status::text, public.user_email(v_order.user_id), v_order.language,
                                 public.order_email_data(p_order_id));
  end if;
  return jsonb_build_object('id', p_order_id, 'status', p_status);
end;
$$;

-- ---------------------------------------------------------------------------
-- Staff: send or replace a quote (QUO-1 .. QUO-6)
-- p_items: [{orderItemId, isAvailable, unitPrice, providerId?, unitCost?,
--            substituteProductId?, quantity?}]
-- A line with substituteProductId proposes another product for orderItemId.
-- ---------------------------------------------------------------------------
create or replace function public.send_quote(
  p_order_id uuid,
  p_items jsonb,
  p_delivery_fee integer,
  p_expires_in_hours integer,
  p_customer_note text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_order public.orders;
  v_quote_id uuid;
  v_version int;
  v_line jsonb;
  v_oi public.order_items;
  v_sub public.products;
  v_qi_id uuid;
  v_unit int;
  v_qty int;
  v_available boolean;
  v_subtotal bigint := 0;
  v_any_available boolean := false;
  v_sort int := 0;
  v_seen uuid[] := '{}';
  v_provider uuid;
  v_cost int;
  v_product uuid;
  v_name_ar text;
  v_name_en text;
  v_est_min int;
  v_est_max int;
  v_is_sub boolean;
begin
  if not public.is_staff() then
    perform public.app_error('FORBIDDEN');
  end if;
  select * into v_order from public.orders where id = p_order_id for update;
  if not found then
    perform public.app_error('NOT_FOUND');
  end if;
  if v_order.status not in ('requested', 'checking', 'quoted') then
    perform public.app_error('INVALID_STATUS');
  end if;
  if p_delivery_fee is null or p_delivery_fee < 0 or p_delivery_fee > 10000000 then
    perform public.app_error('VALIDATION_ERROR', 'deliveryFee');
  end if;
  if p_expires_in_hours is null or p_expires_in_hours not between 1 and 336 then
    perform public.app_error('VALIDATION_ERROR', 'expiresInHours');
  end if;
  if jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    perform public.app_error('VALIDATION_ERROR', 'items');
  end if;

  if v_order.status = 'requested' then
    update public.orders set status = 'checking' where id = p_order_id;
  end if;

  -- Replace any active quote (QUO-6): it can never be accepted again.
  update public.quotes set status = 'replaced' where order_id = p_order_id and status = 'active';
  select coalesce(max(version), 0) + 1 into v_version from public.quotes where order_id = p_order_id;

  insert into public.quotes (order_id, version, status, subtotal, delivery_fee, total, customer_note, expires_at, created_by)
  values (p_order_id, v_version, 'active', 0, p_delivery_fee, 0, nullif(trim(coalesce(p_customer_note, '')), ''),
          now() + make_interval(hours => p_expires_in_hours), auth.uid())
  returning id into v_quote_id;

  for v_line in select * from jsonb_array_elements(p_items)
  loop
    begin
      select * into strict v_oi from public.order_items
      where id = (v_line ->> 'orderItemId')::uuid and order_id = p_order_id;
    exception when others then
      perform public.app_error('VALIDATION_ERROR', 'items.orderItemId');
    end;

    v_is_sub := (v_line ->> 'substituteProductId') is not null;
    v_available := coalesce((v_line ->> 'isAvailable')::boolean, true);
    begin
      v_unit := (v_line ->> 'unitPrice')::int;
      v_qty := coalesce((v_line ->> 'quantity')::int, v_oi.quantity);
      v_provider := (v_line ->> 'providerId')::uuid;
      v_cost := (v_line ->> 'unitCost')::int;
    exception when others then
      perform public.app_error('VALIDATION_ERROR', 'items');
    end;
    if v_qty not between 1 and 99 then
      perform public.app_error('VALIDATION_ERROR', 'items.quantity');
    end if;
    if v_available and (v_unit is null or v_unit <= 0) then
      perform public.app_error('VALIDATION_ERROR', 'items.unitPrice');
    end if;
    if v_cost is not null and v_cost < 0 then
      perform public.app_error('VALIDATION_ERROR', 'items.unitCost');
    end if;
    if v_provider is not null and not exists (select 1 from public.providers where id = v_provider) then
      perform public.app_error('VALIDATION_ERROR', 'items.providerId');
    end if;

    if v_is_sub then
      begin
        select * into strict v_sub from public.products where id = (v_line ->> 'substituteProductId')::uuid
          and status = 'published';
      exception when others then
        perform public.app_error('VALIDATION_ERROR', 'items.substituteProductId');
      end;
      v_product := v_sub.id; v_name_ar := v_sub.name_ar; v_name_en := v_sub.name_en;
      v_est_min := v_sub.price_min; v_est_max := v_sub.price_max;
    else
      if v_oi.id = any (v_seen) then
        perform public.app_error('VALIDATION_ERROR', 'items.duplicate');
      end if;
      v_seen := v_seen || v_oi.id;
      v_product := v_oi.product_id; v_name_ar := v_oi.name_ar; v_name_en := v_oi.name_en;
      v_est_min := v_oi.price_min; v_est_max := v_oi.price_max;
      v_qty := v_oi.quantity;
    end if;

    insert into public.quote_items (quote_id, order_item_id, product_id, name_ar, name_en, quantity, unit_price,
                                    estimate_min, estimate_max, is_available, is_substitute, is_above_range, sort_order)
    values (v_quote_id, v_oi.id, v_product, v_name_ar, v_name_en, v_qty,
            case when v_available then v_unit else null end,
            v_est_min, v_est_max, v_available, v_is_sub,
            v_available and v_est_max is not null and v_unit > v_est_max, v_sort)
    returning id into v_qi_id;
    v_sort := v_sort + 1;

    if v_provider is not null or v_cost is not null then
      insert into public.quote_costs (quote_item_id, provider_id, unit_cost) values (v_qi_id, v_provider, v_cost);
      if v_provider is not null and v_product is not null then
        insert into public.product_providers (product_id, provider_id, last_cost, checked_at)
        values (v_product, v_provider, v_cost, now())
        on conflict (product_id, provider_id) do update
          set last_cost = coalesce(excluded.last_cost, public.product_providers.last_cost), checked_at = now();
      end if;
    end if;

    if v_available then
      v_subtotal := v_subtotal + v_qty::bigint * v_unit;
      v_any_available := true;
    end if;
  end loop;

  -- Every ordered item must be answered.
  if exists (select 1 from public.order_items where order_id = p_order_id and not (id = any (v_seen))) then
    perform public.app_error('VALIDATION_ERROR', 'items.missing');
  end if;
  if not v_any_available then
    perform public.app_error('VALIDATION_ERROR', 'items.noneAvailable');
  end if;

  update public.quotes set subtotal = v_subtotal, total = v_subtotal + p_delivery_fee where id = v_quote_id;

  if v_order.status <> 'quoted' then
    update public.orders set status = 'quoted' where id = p_order_id;
  else
    update public.orders set updated_at = now() where id = p_order_id;
  end if;

  insert into public.audit_log (actor_id, action, entity, entity_id, after)
  select auth.uid(), 'quote.sent', 'quote', v_quote_id::text,
         jsonb_build_object('orderId', p_order_id, 'version', v_version, 'total', q.total,
           'items', (select jsonb_agg(jsonb_build_object('productId', product_id, 'unitPrice', unit_price, 'available', is_available))
                     from public.quote_items where quote_id = v_quote_id))
  from public.quotes q where q.id = v_quote_id;

  perform public.enqueue_email('quote_sent', public.user_email(v_order.user_id), v_order.language,
    public.order_email_data(p_order_id) || (select jsonb_build_object('quoteId', id, 'total', total, 'expiresAt', expires_at, 'version', version)
                                           from public.quotes where id = v_quote_id));

  return (select jsonb_build_object('id', id, 'orderId', order_id, 'version', version, 'subtotal', subtotal,
                                    'deliveryFee', delivery_fee, 'total', total, 'expiresAt', expires_at)
          from public.quotes where id = v_quote_id);
end;
$$;

-- ---------------------------------------------------------------------------
-- Customer: accept or decline the whole quote (QUO-5, QUO-7). One transaction.
-- ---------------------------------------------------------------------------
create or replace function public.accept_quote(p_quote_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_quote public.quotes;
  v_order public.orders;
begin
  if auth.uid() is null then
    perform public.app_error('UNAUTHENTICATED');
  end if;
  select * into v_quote from public.quotes where id = p_quote_id;
  if not found then
    perform public.app_error('NOT_FOUND');
  end if;
  select * into v_order from public.orders where id = v_quote.order_id for update;
  if v_order.user_id is distinct from auth.uid() then
    perform public.app_error('NOT_FOUND');
  end if;
  select * into v_quote from public.quotes where id = p_quote_id for update;

  if v_quote.status = 'replaced' then
    perform public.app_error('QUOTE_REPLACED');
  elsif v_quote.status = 'expired' or (v_quote.status = 'active' and v_quote.expires_at <= now()) then
    perform public.app_error('QUOTE_EXPIRED');
  elsif v_quote.status <> 'active' or v_order.status <> 'quoted' then
    perform public.app_error('INVALID_STATUS');
  end if;

  update public.quotes set status = 'accepted', decided_at = now() where id = p_quote_id;
  update public.orders set status = 'accepted' where id = v_order.id;

  perform public.enqueue_email('quote_accepted_customer', public.user_email(v_order.user_id), v_order.language,
    public.order_email_data(v_order.id) || jsonb_build_object('total', v_quote.total));
  perform public.enqueue_email('quote_accepted_staff', public.staff_email(), 'en',
    public.order_email_data(v_order.id) || jsonb_build_object('total', v_quote.total));
  return jsonb_build_object('orderId', v_order.id, 'quoteId', p_quote_id, 'status', 'accepted');
end;
$$;

create or replace function public.decline_quote(p_quote_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_quote public.quotes;
  v_order public.orders;
begin
  if auth.uid() is null then
    perform public.app_error('UNAUTHENTICATED');
  end if;
  select * into v_quote from public.quotes where id = p_quote_id;
  if not found then
    perform public.app_error('NOT_FOUND');
  end if;
  select * into v_order from public.orders where id = v_quote.order_id for update;
  if v_order.user_id is distinct from auth.uid() then
    perform public.app_error('NOT_FOUND');
  end if;
  select * into v_quote from public.quotes where id = p_quote_id for update;
  if v_quote.status = 'replaced' then
    perform public.app_error('QUOTE_REPLACED');
  elsif v_quote.status <> 'active' or v_order.status <> 'quoted' then
    perform public.app_error('INVALID_STATUS');
  end if;

  update public.quotes set status = 'declined', decided_at = now() where id = p_quote_id;
  update public.orders set status = 'declined' where id = v_order.id;
  perform public.enqueue_email('quote_declined_staff', public.staff_email(), 'en', public.order_email_data(v_order.id));
  return jsonb_build_object('orderId', v_order.id, 'quoteId', p_quote_id, 'status', 'declined');
end;
$$;

-- Customer: ask for a fresh price after expiry (QUO-7).
create or replace function public.request_requote(p_order_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_order public.orders;
begin
  if auth.uid() is null then
    perform public.app_error('UNAUTHENTICATED');
  end if;
  select * into v_order from public.orders where id = p_order_id for update;
  if not found or v_order.user_id is distinct from auth.uid() then
    perform public.app_error('NOT_FOUND');
  end if;
  if v_order.status <> 'expired' then
    perform public.app_error('INVALID_STATUS');
  end if;
  update public.orders set status = 'checking' where id = p_order_id;
  perform public.enqueue_email('requote_requested_staff', public.staff_email(), 'en', public.order_email_data(p_order_id));
  return jsonb_build_object('id', p_order_id, 'status', 'checking');
end;
$$;

-- ---------------------------------------------------------------------------
-- Staff: notes, cash payments, price history, dashboard
-- ---------------------------------------------------------------------------
create or replace function public.add_order_note(p_order_id uuid, p_note text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
begin
  if not public.is_staff() then
    perform public.app_error('FORBIDDEN');
  end if;
  if not exists (select 1 from public.orders where id = p_order_id) then
    perform public.app_error('NOT_FOUND');
  end if;
  if p_note is null or char_length(trim(p_note)) not between 1 and 2000 then
    perform public.app_error('VALIDATION_ERROR', 'note');
  end if;
  insert into public.order_notes (order_id, author_id, note) values (p_order_id, auth.uid(), trim(p_note))
  returning id into v_id;
  return jsonb_build_object('id', v_id);
end;
$$;

create or replace function public.record_cash_payment(p_order_id uuid, p_amount integer default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_order public.orders;
  v_quote public.quotes;
  v_id uuid;
begin
  if not public.is_staff() then
    perform public.app_error('FORBIDDEN');
  end if;
  select * into v_order from public.orders where id = p_order_id for update;
  if not found then
    perform public.app_error('NOT_FOUND');
  end if;
  if v_order.status not in ('accepted', 'preparing', 'shipped', 'delivered') or v_order.payment_status = 'paid' then
    perform public.app_error('INVALID_STATUS');
  end if;
  select * into v_quote from public.quotes where order_id = p_order_id and status = 'accepted';
  if p_amount is not null and p_amount < 0 then
    perform public.app_error('VALIDATION_ERROR', 'amount');
  end if;
  insert into public.payments (order_id, quote_id, method, amount, status, recorded_by)
  values (p_order_id, v_quote.id, 'cash_on_delivery', coalesce(p_amount, v_quote.total, 0), 'paid', auth.uid())
  returning id into v_id;
  update public.orders set payment_status = 'paid' where id = p_order_id;
  insert into public.audit_log (actor_id, action, entity, entity_id, after)
  values (auth.uid(), 'payment.recorded', 'order', p_order_id::text,
          jsonb_build_object('amount', coalesce(p_amount, v_quote.total, 0)));
  return jsonb_build_object('id', v_id, 'paymentStatus', 'paid');
end;
$$;

create or replace function public.product_price_history(p_product_id uuid)
returns table (unit_price integer, quote_status public.quote_status, order_number text, quoted_at timestamptz)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.is_staff() then
    perform public.app_error('FORBIDDEN');
  end if;
  return query
    select qi.unit_price, q.status, o.number, q.created_at
    from public.quote_items qi
    join public.quotes q on q.id = qi.quote_id
    join public.orders o on o.id = q.order_id
    where qi.product_id = p_product_id and qi.is_available and qi.unit_price is not null
    order by q.created_at desc
    limit 10;
end;
$$;

create or replace function public.admin_dashboard()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.is_staff() then
    perform public.app_error('FORBIDDEN');
  end if;
  return jsonb_build_object(
    'waitingForPrice', (select count(*) from public.orders where status in ('requested', 'checking')),
    'waitingOver24h', (select count(*) from public.orders where status in ('requested', 'checking')
                        and status_changed_at < now() - interval '24 hours'),
    'quotesExpiringSoon', (select count(*) from public.quotes where status = 'active'
                            and expires_at < now() + interval '12 hours'),
    'acceptedOrders', (select count(*) from public.orders where status = 'accepted'),
    'newToday', (select count(*) from public.orders
                 where created_at >= (date_trunc('day', now() at time zone 'Africa/Cairo') at time zone 'Africa/Cairo'))
  );
end;
$$;

-- ---------------------------------------------------------------------------
-- Scheduled: expire quotes and send reminders once (every 10 minutes)
-- ---------------------------------------------------------------------------
create or replace function public.expire_quotes()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_row record;
  v_expired int := 0;
  v_reminded int := 0;
begin
  for v_row in
    select q.id as quote_id, o.id as order_id, o.user_id, o.language, o.status
    from public.quotes q join public.orders o on o.id = q.order_id
    where q.status = 'active' and q.expires_at <= now()
    for update of q, o skip locked
  loop
    update public.quotes set status = 'expired' where id = v_row.quote_id;
    if v_row.status = 'quoted' then
      update public.orders set status = 'expired' where id = v_row.order_id;
    end if;
    perform public.enqueue_email('quote_expired', public.user_email(v_row.user_id), v_row.language,
                                 public.order_email_data(v_row.order_id));
    v_expired := v_expired + 1;
  end loop;

  for v_row in
    select q.id as quote_id, q.expires_at, o.id as order_id, o.user_id, o.language
    from public.quotes q join public.orders o on o.id = q.order_id
    where q.status = 'active' and q.reminder_sent_at is null
      and q.expires_at > now() and q.expires_at <= now() + interval '12 hours'
      and q.created_at <= q.expires_at - interval '12 hours'
    for update of q skip locked
  loop
    update public.quotes set reminder_sent_at = now() where id = v_row.quote_id;
    perform public.enqueue_email('quote_reminder', public.user_email(v_row.user_id), v_row.language,
      public.order_email_data(v_row.order_id) || jsonb_build_object('quoteId', v_row.quote_id, 'expiresAt', v_row.expires_at));
    v_reminded := v_reminded + 1;
  end loop;

  return jsonb_build_object('expired', v_expired, 'reminded', v_reminded);
end;
$$;

-- Outbox claim for the email job (service role only).
create or replace function public.claim_emails(p_limit integer default 20)
returns setof public.email_outbox
language sql
security definer
set search_path = ''
as $$
  update public.email_outbox e
  set status = 'sending', attempts = attempts + 1
  where e.id in (
    select id from public.email_outbox
    where (status = 'pending' or (status = 'failed' and attempts < 8)
           or (status = 'sending' and send_after < now() - interval '10 minutes'))
      and send_after <= now()
    order by created_at
    limit p_limit
    for update skip locked
  )
  returning e.*;
$$;

create or replace function public.finish_email(p_id uuid, p_ok boolean, p_error text default null)
returns void
language sql
security definer
set search_path = ''
as $$
  update public.email_outbox
  set status = case when p_ok then 'sent' else 'failed' end,
      sent_at = case when p_ok then now() else null end,
      last_error = case when p_ok then null else left(p_error, 1000) end,
      -- back off: 1, 2, 4, 8 ... minutes
      send_after = case when p_ok then send_after else now() + make_interval(mins => power(2, least(attempts, 8))::int) end
  where id = p_id;
$$;

-- ---------------------------------------------------------------------------
-- Execute permissions. Supabase grants EXECUTE to anon by default; tighten.
-- ---------------------------------------------------------------------------
revoke execute on all functions in schema public from public, anon, authenticated;

grant execute on function public.normalize_search(text) to anon, authenticated;
grant execute on function public.current_app_role() to authenticated;
grant execute on function public.is_staff() to anon, authenticated;
grant execute on function public.is_admin() to anon, authenticated;
grant execute on function public.has_staff_mfa() to anon, authenticated;
grant execute on function public.setting(text) to anon, authenticated;

grant execute on function public.create_order(uuid, jsonb, text, text) to authenticated;
grant execute on function public.cancel_order(uuid, text) to authenticated;
grant execute on function public.accept_quote(uuid) to authenticated;
grant execute on function public.decline_quote(uuid) to authenticated;
grant execute on function public.request_requote(uuid) to authenticated;
grant execute on function public.set_order_status(uuid, public.order_status) to authenticated;
grant execute on function public.send_quote(uuid, jsonb, integer, integer, text) to authenticated;
grant execute on function public.add_order_note(uuid, text) to authenticated;
grant execute on function public.record_cash_payment(uuid, integer) to authenticated;
grant execute on function public.product_price_history(uuid) to authenticated;
grant execute on function public.admin_dashboard() to authenticated;
grant execute on function public.set_user_role(uuid, public.user_role) to authenticated;
grant execute on function public.product_missing_fields(public.products) to authenticated;

grant execute on function public.expire_quotes() to service_role;
grant execute on function public.claim_emails(integer) to service_role;
grant execute on function public.finish_email(uuid, boolean, text) to service_role;

-- Trigger functions run as their owner; they need no grants. Keep future
-- functions closed by default too.
alter default privileges in schema public revoke execute on functions from public, anon, authenticated;

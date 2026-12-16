-- M5: audit trail for admin-managed tables, user list for admins, and
-- settings validation.

-- Generic audit trigger (ADM-5). Writes go through RLS (admin only); this
-- records who changed what, with before and after values.
create or replace function public.audit_row_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_entity text := tg_argv[0];
  v_id text;
  v_before jsonb;
  v_after jsonb;
begin
  if tg_op = 'DELETE' then
    v_before := to_jsonb(old);
  elsif tg_op = 'INSERT' then
    v_after := to_jsonb(new);
  else
    v_before := to_jsonb(old);
    v_after := to_jsonb(new);
    -- Ignore no-op updates and bookkeeping columns.
    if (v_before - 'updated_at' - 'updated_by' - 'search_text') = (v_after - 'updated_at' - 'updated_by' - 'search_text') then
      return new;
    end if;
  end if;
  v_id := coalesce(v_after ->> 'id', v_before ->> 'id', v_after ->> 'key', v_before ->> 'key');
  insert into public.audit_log (actor_id, action, entity, entity_id, before, after)
  values (auth.uid(), v_entity || '.' || lower(case tg_op when 'INSERT' then 'created' when 'UPDATE' then 'updated' else 'deleted' end),
          v_entity, v_id, v_before - 'search_text', v_after - 'search_text');
  return coalesce(new, old);
end;
$$;

create trigger providers_audit after insert or update or delete on public.providers
  for each row execute function public.audit_row_change('provider');
create trigger governorates_audit after insert or update or delete on public.governorates
  for each row execute function public.audit_row_change('governorate');
create trigger settings_audit after insert or update or delete on public.settings
  for each row execute function public.audit_row_change('setting');
create trigger categories_audit after insert or update or delete on public.categories
  for each row execute function public.audit_row_change('category');
create trigger brands_audit after insert or update or delete on public.brands
  for each row execute function public.audit_row_change('brand');

-- Settings: record who changed them, and keep values the right shape.
create or replace function public.settings_before_write()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  new.updated_by := coalesce(auth.uid(), new.updated_by);
  if new.key in ('quote_default_hours', 'response_time_hours')
     and (jsonb_typeof(new.value) <> 'number' or (new.value)::numeric not between 1 and 336) then
    perform public.app_error('VALIDATION_ERROR', new.key);
  end if;
  if new.key = 'staff_mfa_required' and jsonb_typeof(new.value) <> 'boolean' then
    perform public.app_error('VALIDATION_ERROR', new.key);
  end if;
  if new.key in ('staff_email', 'whatsapp_number') and jsonb_typeof(new.value) <> 'string' then
    perform public.app_error('VALIDATION_ERROR', new.key);
  end if;
  return new;
end;
$$;
create trigger settings_before_write before insert or update on public.settings
  for each row execute function public.settings_before_write();

-- Delivery fees stay within sensible bounds (piasters).
alter table public.governorates drop constraint if exists governorates_fee_range;
alter table public.governorates add constraint governorates_fee_range check (delivery_fee between 0 and 1000000);

-- Users page (admin only): profiles joined with sign-in email.
create or replace function public.admin_users(p_search text default null, p_role public.user_role default null, p_limit int default 50, p_offset int default 0)
returns table (id uuid, email text, full_name text, phone text, role public.user_role, language public.app_language,
               created_at timestamptz, last_sign_in_at timestamptz, order_count bigint, has_mfa boolean, total_count bigint)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    perform public.app_error('FORBIDDEN');
  end if;
  return query
    select p.id, u.email::text, p.full_name, p.phone, p.role, p.language, p.created_at, u.last_sign_in_at,
           (select count(*) from public.orders o where o.user_id = p.id),
           exists (select 1 from auth.mfa_factors f where f.user_id = p.id and f.status = 'verified'),
           count(*) over ()
    from public.profiles p
    join auth.users u on u.id = p.id
    where (p_role is null or p.role = p_role)
      and (p_search is null or p_search = ''
           or u.email ilike '%' || p_search || '%'
           or p.full_name ilike '%' || p_search || '%'
           or p.phone ilike '%' || regexp_replace(p_search, '^0', '') || '%')
    order by (p.role <> 'customer') desc, p.created_at desc
    limit least(greatest(p_limit, 1), 100) offset greatest(p_offset, 0);
end;
$$;
grant execute on function public.admin_users(text, public.user_role, int, int) to authenticated;

-- Staff order list (waiting list and search). Oldest first in the queue.
create or replace function public.staff_orders(p_status text default 'waiting', p_search text default null,
                                               p_limit int default 25, p_offset int default 0)
returns table (id uuid, number text, status public.order_status, payment_status public.payment_status,
               customer_name text, customer_phone text, governorate text, item_count bigint,
               estimate_min int, estimate_max int, quote_total int, quote_expires_at timestamptz,
               created_at timestamptz, status_changed_at timestamptz, total_count bigint)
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
    select o.id, o.number, o.status, o.payment_status,
           coalesce(o.contact_snapshot ->> 'fullName', p.full_name),
           coalesce(o.contact_snapshot ->> 'phone', p.phone),
           o.address_snapshot ->> 'governorateEn',
           (select coalesce(sum(i.quantity), 0) from public.order_items i where i.order_id = o.id),
           o.estimate_min, o.estimate_max,
           q.total, q.expires_at,
           o.created_at, o.status_changed_at,
           count(*) over ()
    from public.orders o
    left join public.profiles p on p.id = o.user_id
    left join lateral (select q2.total, q2.expires_at from public.quotes q2
                       where q2.order_id = o.id and q2.status in ('active', 'accepted')
                       order by q2.version desc limit 1) q on true
    where (case p_status
             when 'waiting' then o.status in ('requested', 'checking')
             when 'quoted' then o.status = 'quoted'
             when 'active' then o.status in ('accepted', 'preparing', 'shipped')
             when 'closed' then o.status in ('delivered', 'cancelled', 'declined', 'unavailable', 'expired')
             when 'all' then true
             else o.status::text = p_status
           end)
      and (p_search is null or p_search = ''
           or o.number ilike '%' || p_search || '%'
           or coalesce(o.contact_snapshot ->> 'fullName', p.full_name, '') ilike '%' || p_search || '%'
           or coalesce(o.contact_snapshot ->> 'phone', p.phone, '') ilike '%' || regexp_replace(p_search, '^0', '') || '%')
    order by case when p_status in ('waiting', 'quoted') then o.status_changed_at end asc nulls last,
             o.created_at desc
    limit least(greatest(p_limit, 1), 100) offset greatest(p_offset, 0);
end;
$$;
grant execute on function public.staff_orders(text, text, int, int) to authenticated;

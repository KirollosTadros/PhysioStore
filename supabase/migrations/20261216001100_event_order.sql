-- Several status changes can happen in one transaction (requested → checking →
-- quoted when staff send the first quote). now() is fixed per transaction, so
-- give each event the real clock time to keep the history in order.
alter table public.order_events alter column created_at set default clock_timestamp();

-- The staff list also shows the governorate in Arabic.
drop function if exists public.staff_orders(text, text, int, int);
create or replace function public.staff_orders(p_status text default 'waiting', p_search text default null,
                                               p_limit int default 25, p_offset int default 0)
returns table (id uuid, number text, status public.order_status, payment_status public.payment_status,
               customer_name text, customer_phone text, governorate text, governorate_ar text, item_count bigint,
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
           o.address_snapshot ->> 'governorateAr',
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

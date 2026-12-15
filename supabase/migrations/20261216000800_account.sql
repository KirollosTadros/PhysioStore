-- ACC-6: several addresses, exactly one default; ACC-7: account deletion.

-- The first address becomes the default; deleting the default promotes the newest remaining one.
create or replace function public.addresses_default_guard()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  -- Rows this trigger updates itself are not checked again.
  if pg_trigger_depth() > 1 then
    return new;
  end if;
  if tg_op = 'INSERT' then
    if new.is_default then
      update public.addresses set is_default = false where user_id = new.user_id and is_default;
    elsif not exists (select 1 from public.addresses where user_id = new.user_id) then
      new.is_default := true;
    end if;
    return new;
  elsif tg_op = 'UPDATE' then
    if new.user_id <> old.user_id then
      perform public.app_error('FORBIDDEN');
    end if;
    if new.is_default and not old.is_default then
      update public.addresses set is_default = false where user_id = new.user_id and is_default and id <> new.id;
    elsif old.is_default and not new.is_default then
      -- Unsetting the only default is not allowed; pick another address as default instead.
      perform public.app_error('VALIDATION_ERROR', 'isDefault');
    end if;
    return new;
  end if;
  return null;
end;
$$;
create trigger addresses_default_before before insert or update on public.addresses
  for each row execute function public.addresses_default_guard();

create or replace function public.addresses_after_delete()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if old.is_default then
    update public.addresses set is_default = true
    where id = (select id from public.addresses where user_id = old.user_id order by created_at desc limit 1);
  end if;
  return null;
end;
$$;
create trigger addresses_default_after_delete after delete on public.addresses
  for each row execute function public.addresses_after_delete();

-- Called by the server (secret key) just before deleting the auth user.
-- Orders keep their snapshots and become detached (orders.user_id -> null).
create or replace function public.prepare_account_deletion(p_user_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  -- Checked here because the auth server hides the trigger's error message.
  if (select role from public.profiles where id = p_user_id) = 'admin'
     and (select count(*) from public.profiles where role = 'admin') <= 1 then
    perform public.app_error('LAST_ADMIN');
  end if;
  if exists (
    select 1 from public.orders
    where user_id = p_user_id and status in ('accepted', 'preparing', 'shipped')
  ) then
    perform public.app_error('ACTIVE_ORDERS', 'Finish or cancel orders in progress first.');
  end if;
  -- Open requests are closed through valid transitions so staff do not work on them.
  update public.orders set status = 'cancelled', cancel_reason = 'account_deleted'
  where user_id = p_user_id and status in ('requested', 'checking');
  update public.quotes q set status = 'declined', decided_at = now()
  from public.orders o
  where o.id = q.order_id and o.user_id = p_user_id and o.status = 'quoted' and q.status = 'active';
  update public.orders set status = 'declined'
  where user_id = p_user_id and status = 'quoted';
  insert into public.audit_log (actor_id, action, entity, entity_id)
  values (null, 'account.deleted', 'profile', p_user_id::text);
end;
$$;
revoke execute on function public.prepare_account_deletion(uuid) from public, anon, authenticated;
grant execute on function public.prepare_account_deletion(uuid) to service_role;
revoke execute on function public.addresses_default_guard() from public, anon, authenticated;
revoke execute on function public.addresses_after_delete() from public, anon, authenticated;

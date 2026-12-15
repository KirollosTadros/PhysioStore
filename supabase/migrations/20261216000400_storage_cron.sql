-- Product image storage: public read, admin write. JPG, PNG or WebP up to 5 MB.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('product-images', 'product-images', true, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update set public = excluded.public, file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

create policy "product images admin insert" on storage.objects for insert to authenticated
  with check (bucket_id = 'product-images' and (select public.is_admin()));
create policy "product images admin update" on storage.objects for update to authenticated
  using (bucket_id = 'product-images' and (select public.is_admin()));
create policy "product images admin delete" on storage.objects for delete to authenticated
  using (bucket_id = 'product-images' and (select public.is_admin()));

-- Default settings
insert into public.settings (key, value) values
  ('quote_default_hours', '48'),
  ('staff_email', '"staff@physio-store.test"'),
  ('staff_mfa_required', 'true'),
  ('response_time_hours', '24'),
  ('whatsapp_number', '"201000000000"')
on conflict (key) do nothing;

-- Scheduled jobs (Supabase Cron).
create extension if not exists pg_cron;
create extension if not exists pg_net with schema extensions;

-- Every 10 minutes: expire old quotes and send expiry reminders once.
select cron.schedule('physio-expire-quotes', '*/10 * * * *', $$select public.expire_quotes()$$);

-- Every minute: ask the website to send waiting emails. The URL and secret are
-- read from Vault (secrets 'email_job_url' and 'cron_secret'); if they are not
-- configured (for example in local development) the job does nothing.
create or replace function public.dispatch_email_job()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_url text;
  v_secret text;
begin
  select decrypted_secret into v_url from vault.decrypted_secrets where name = 'email_job_url';
  select decrypted_secret into v_secret from vault.decrypted_secrets where name = 'cron_secret';
  if v_url is null or v_secret is null then
    return;
  end if;
  if not exists (select 1 from public.email_outbox where status in ('pending', 'failed', 'sending') and send_after <= now()) then
    return;
  end if;
  perform net.http_post(
    url := v_url,
    headers := jsonb_build_object('Authorization', 'Bearer ' || v_secret, 'Content-Type', 'application/json'),
    body := '{}'::jsonb
  );
end;
$$;
revoke execute on function public.dispatch_email_job() from public, anon, authenticated;

select cron.schedule('physio-send-emails', '* * * * *', $$select public.dispatch_email_job()$$);

-- Fix: text[] || 'literal' parsed the literal as an array. Use array_append.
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
  if coalesce(trim(p.name_ar), '') = '' then v_missing := array_append(v_missing, 'name_ar'); end if;
  if coalesce(trim(p.name_en), '') = '' then v_missing := array_append(v_missing, 'name_en'); end if;
  if coalesce(trim(p.short_ar), '') = '' then v_missing := array_append(v_missing, 'short_ar'); end if;
  if coalesce(trim(p.short_en), '') = '' then v_missing := array_append(v_missing, 'short_en'); end if;
  if coalesce(trim(p.description_ar), '') = '' then v_missing := array_append(v_missing, 'description_ar'); end if;
  if coalesce(trim(p.description_en), '') = '' then v_missing := array_append(v_missing, 'description_en'); end if;
  if p.price_min is null then v_missing := array_append(v_missing, 'price_min'); end if;
  if p.price_max is null then v_missing := array_append(v_missing, 'price_max'); end if;
  if not exists (select 1 from public.product_images where product_id = p.id) then
    v_missing := array_append(v_missing, 'images');
  end if;
  if not exists (select 1 from public.product_categories where product_id = p.id) then
    v_missing := array_append(v_missing, 'categories');
  end if;
  return v_missing;
end;
$$;

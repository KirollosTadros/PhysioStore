-- Include category names (and their parents) in product search text, so
-- searching a category word such as "أجهزة" finds its products.
create or replace function public.products_before_write()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_brand text;
  v_categories text;
  v_missing text[];
begin
  select name into v_brand from public.brands where id = new.brand_id;
  select string_agg(concat_ws(' ', c.name_ar, c.name_en, parent.name_ar, parent.name_en), ' ')
    into v_categories
  from public.product_categories pc
  join public.categories c on c.id = pc.category_id
  left join public.categories parent on parent.id = c.parent_id
  where pc.product_id = new.id;

  new.search_text := public.normalize_search(
    concat_ws(' ', new.name_ar, new.name_en, v_brand, new.model_number, new.sku, v_categories));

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

create or replace function public.product_categories_refresh_search()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.products set search_text = search_text
  where id = coalesce(new.product_id, old.product_id);
  return null;
end;
$$;
create trigger product_categories_refresh_search after insert or delete on public.product_categories
  for each row execute function public.product_categories_refresh_search();

create or replace function public.categories_refresh_search()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if old.name_ar is distinct from new.name_ar or old.name_en is distinct from new.name_en then
    update public.products p set search_text = search_text
    where exists (select 1 from public.product_categories pc
                  join public.categories c on c.id = pc.category_id
                  where pc.product_id = p.id and (c.id = new.id or c.parent_id = new.id));
  end if;
  return new;
end;
$$;
create trigger categories_refresh_search after update on public.categories
  for each row execute function public.categories_refresh_search();

-- Refresh existing rows.
update public.products set search_text = search_text;

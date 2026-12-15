-- Product administration (PRD-1..7). Admin only, checked inside each function.
-- Field names in PRODUCT_INCOMPLETE details are column names; the UI maps them to inputs.

create or replace function public.slugify(p text)
returns text
language sql
immutable
set search_path = ''
as $$
  select nullif(trim(both '-' from regexp_replace(lower(coalesce(p, '')), '[^a-z0-9]+', '-', 'g')), '');
$$;

-- A free slug based on p_base: base, base-2, base-3, ...
create or replace function public.unique_product_slug(p_base text, p_except uuid default null)
returns text
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_base text := coalesce(left(public.slugify(p_base), 80), 'product');
  v_slug text := v_base;
  v_n int := 1;
begin
  v_base := trim(both '-' from v_base);
  v_slug := v_base;
  while exists (select 1 from public.products where slug = v_slug and id is distinct from p_except) loop
    v_n := v_n + 1;
    v_slug := v_base || '-' || v_n;
  end loop;
  return v_slug;
end;
$$;

/*
  p: {
    nameAr, nameEn, shortAr, shortEn, descriptionAr, descriptionEn,
    slug?, sku?, modelNumber?, brandId?, priceMin?, priceMax? (piasters), warrantyMonths?,
    availability, isFeatured, specs: [{labelAr,labelEn,valueAr,valueEn}],
    categoryIds: [uuid], bodyPartIds: [uuid],
    images: [{path, altAr?, altEn?}]  (order = display order; first is the main image),
    providers: [{providerId, lastCost?, isPreferred?}],
    status?: 'draft' | 'published'
  }
*/
create or replace function public.admin_save_product(p_id uuid, p jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid := p_id;
  v_current public.products;
  v_target public.product_status;
  v_slug text;
  v_specs jsonb := coalesce(p->'specs', '[]'::jsonb);
  v_images jsonb := coalesce(p->'images', '[]'::jsonb);
  v_cats uuid[];
  v_parts uuid[];
  v_providers jsonb := coalesce(p->'providers', '[]'::jsonb);
  v_img jsonb;
  v_i int := 0;
begin
  if not public.is_admin() then
    perform public.app_error('FORBIDDEN');
  end if;
  if jsonb_typeof(v_specs) <> 'array' or jsonb_array_length(v_specs) > 40 then
    perform public.app_error('VALIDATION_ERROR', 'specs');
  end if;
  if jsonb_typeof(v_images) <> 'array' or jsonb_array_length(v_images) > 8 then
    perform public.app_error('VALIDATION_ERROR', 'images');
  end if;
  select coalesce(array_agg(x::uuid), '{}') into v_cats from jsonb_array_elements_text(coalesce(p->'categoryIds', '[]')) x;
  select coalesce(array_agg(x::uuid), '{}') into v_parts from jsonb_array_elements_text(coalesce(p->'bodyPartIds', '[]')) x;

  if v_id is null then
    v_slug := public.unique_product_slug(coalesce(nullif(p->>'slug', ''), nullif(p->>'nameEn', ''), 'product'));
    insert into public.products (slug, status) values (v_slug, 'draft') returning id into v_id;
    insert into public.audit_log (actor_id, action, entity, entity_id, after)
    values (auth.uid(), 'product.created', 'product', v_id::text, jsonb_build_object('slug', v_slug));
    select * into v_current from public.products where id = v_id for update;
  else
    select * into v_current from public.products where id = v_id for update;
    if not found then
      perform public.app_error('NOT_FOUND');
    end if;
    if v_current.status = 'archived' then
      perform public.app_error('INVALID_STATUS', 'Restore the product before editing it.');
    end if;
    v_slug := v_current.slug;
    if nullif(p->>'slug', '') is not null and p->>'slug' <> v_current.slug then
      v_slug := public.slugify(p->>'slug');
      if v_slug is null or exists (select 1 from public.products where slug = v_slug and id <> v_id) then
        perform public.app_error('VALIDATION_ERROR', 'slug');
      end if;
    end if;
  end if;

  -- Unpublishing in the same save: switch first so child edits are not validated as published.
  if nullif(p->>'status', '') = 'draft' and v_current.status = 'published' then
    update public.products set status = 'draft' where id = v_id;
  end if;

  -- Children first (add new rows before removing old ones, so a published product never
  -- passes through an incomplete state), then the product row, which re-validates.
  if exists (select 1 from unnest(v_cats) c where not exists (select 1 from public.categories where id = c)) then
    perform public.app_error('VALIDATION_ERROR', 'categories');
  end if;
  insert into public.product_categories (product_id, category_id)
  select v_id, c from unnest(v_cats) c on conflict do nothing;
  delete from public.product_categories where product_id = v_id and category_id <> all (v_cats);

  if exists (select 1 from unnest(v_parts) b where not exists (select 1 from public.body_parts where id = b)) then
    perform public.app_error('VALIDATION_ERROR', 'bodyParts');
  end if;
  insert into public.product_body_parts (product_id, body_part_id)
  select v_id, b from unnest(v_parts) b on conflict do nothing;
  delete from public.product_body_parts where product_id = v_id and body_part_id <> all (v_parts);

  -- Images are matched by path. Only paths in our bucket (or bundled samples) are accepted.
  for v_img in select * from jsonb_array_elements(v_images) loop
    if coalesce(v_img->>'path', '') !~ '^(products/[a-zA-Z0-9/_\-.]+|/samples/[a-z0-9\-]+\.(svg|png|jpg|webp))$' then
      perform public.app_error('VALIDATION_ERROR', 'images');
    end if;
    update public.product_images
      set sort_order = v_i, alt_ar = nullif(v_img->>'altAr', ''), alt_en = nullif(v_img->>'altEn', '')
      where product_id = v_id and path = v_img->>'path';
    if not found then
      insert into public.product_images (product_id, path, alt_ar, alt_en, sort_order)
      values (v_id, v_img->>'path', nullif(v_img->>'altAr', ''), nullif(v_img->>'altEn', ''), v_i);
    end if;
    v_i := v_i + 1;
  end loop;
  delete from public.product_images
  where product_id = v_id
    and path not in (select x->>'path' from jsonb_array_elements(v_images) x);

  delete from public.product_providers where product_id = v_id;
  insert into public.product_providers (product_id, provider_id, last_cost, checked_at, is_preferred)
  select v_id, (x->>'providerId')::uuid, nullif(x->>'lastCost', '')::int,
         case when nullif(x->>'lastCost', '') is not null then now() end,
         coalesce((x->>'isPreferred')::boolean, false)
  from jsonb_array_elements(v_providers) x
  on conflict do nothing;

  v_target := coalesce(nullif(p->>'status', ''), v_current.status::text)::public.product_status;
  if v_target = 'archived' then
    perform public.app_error('VALIDATION_ERROR', 'status');
  end if;

  update public.products set
    slug = v_slug,
    sku = nullif(trim(p->>'sku'), ''),
    model_number = nullif(trim(p->>'modelNumber'), ''),
    brand_id = nullif(p->>'brandId', '')::uuid,
    name_ar = coalesce(trim(p->>'nameAr'), ''),
    name_en = coalesce(trim(p->>'nameEn'), ''),
    short_ar = coalesce(trim(p->>'shortAr'), ''),
    short_en = coalesce(trim(p->>'shortEn'), ''),
    description_ar = coalesce(trim(p->>'descriptionAr'), ''),
    description_en = coalesce(trim(p->>'descriptionEn'), ''),
    price_min = nullif(p->>'priceMin', '')::int,
    price_max = nullif(p->>'priceMax', '')::int,
    warranty_months = nullif(p->>'warrantyMonths', '')::int,
    specs = v_specs,
    availability = coalesce(nullif(p->>'availability', ''), 'available')::public.product_availability,
    is_featured = coalesce((p->>'isFeatured')::boolean, false),
    status = v_target
  where id = v_id;

  insert into public.audit_log (actor_id, action, entity, entity_id)
  values (auth.uid(), 'product.saved', 'product', v_id::text);

  return jsonb_build_object('id', v_id, 'slug', v_slug, 'status', v_target);
exception
  when check_violation then
    -- e.g. price_max < price_min, warranty out of range
    perform public.app_error('VALIDATION_ERROR', case
      when sqlerrm like '%price_range%' then 'price_max'
      when sqlerrm like '%price_min%' then 'price_min'
      when sqlerrm like '%warranty%' then 'warranty_months'
      else 'product' end);
  when unique_violation then
    perform public.app_error('VALIDATION_ERROR', case when sqlerrm like '%sku%' then 'sku' else 'slug' end);
  when invalid_text_representation then
    perform public.app_error('VALIDATION_ERROR', 'product');
end;
$$;

-- publish | archive | restore (restore returns the product as a draft, PRD-6).
create or replace function public.admin_set_product_status(p_id uuid, p_action text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v public.products;
  v_to public.product_status;
begin
  if not public.is_admin() then
    perform public.app_error('FORBIDDEN');
  end if;
  select * into v from public.products where id = p_id for update;
  if not found then
    perform public.app_error('NOT_FOUND');
  end if;
  v_to := case p_action
    when 'publish' then 'published'
    when 'archive' then 'archived'
    when 'restore' then 'draft'
    when 'unpublish' then 'draft'
  end;
  if v_to is null then
    perform public.app_error('VALIDATION_ERROR', 'action');
  end if;
  if (p_action = 'restore' and v.status <> 'archived')
     or (p_action in ('publish', 'unpublish') and v.status = 'archived')
     or (p_action = 'archive' and v.status = 'archived') then
    perform public.app_error('INVALID_STATUS');
  end if;
  update public.products set status = v_to where id = p_id;
  return jsonb_build_object('id', p_id, 'status', v_to);
end;
$$;

-- PRD-5: copy as a draft with a free slug; images, categories, body parts and providers are copied.
create or replace function public.admin_duplicate_product(p_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v public.products;
  v_new uuid;
  v_slug text;
begin
  if not public.is_admin() then
    perform public.app_error('FORBIDDEN');
  end if;
  select * into v from public.products where id = p_id;
  if not found then
    perform public.app_error('NOT_FOUND');
  end if;
  v_slug := public.unique_product_slug(v.slug || '-copy');
  insert into public.products (slug, sku, model_number, brand_id, name_ar, name_en, short_ar, short_en,
    description_ar, description_en, price_min, price_max, warranty_months, specs, availability, status)
  values (v_slug, null, v.model_number, v.brand_id, v.name_ar || ' (نسخة)', v.name_en || ' (copy)', v.short_ar, v.short_en,
    v.description_ar, v.description_en, v.price_min, v.price_max, v.warranty_months, v.specs, v.availability, 'draft')
  returning id into v_new;
  insert into public.product_images (product_id, path, alt_ar, alt_en, sort_order)
    select v_new, path, alt_ar, alt_en, sort_order from public.product_images where product_id = p_id;
  insert into public.product_categories (product_id, category_id)
    select v_new, category_id from public.product_categories where product_id = p_id;
  insert into public.product_body_parts (product_id, body_part_id)
    select v_new, body_part_id from public.product_body_parts where product_id = p_id;
  insert into public.product_providers (product_id, provider_id, last_cost, checked_at, is_preferred)
    select v_new, provider_id, last_cost, checked_at, is_preferred from public.product_providers where product_id = p_id;
  -- Refresh search text now that categories exist.
  update public.products set search_text = search_text where id = v_new;
  insert into public.audit_log (actor_id, action, entity, entity_id, before)
  values (auth.uid(), 'product.duplicated', 'product', v_new::text, jsonb_build_object('from', p_id));
  return jsonb_build_object('id', v_new, 'slug', v_slug, 'status', 'draft');
end;
$$;

-- Missing fields for the editor's checklist, without trying to publish.
create or replace function public.admin_product_missing(p_id uuid)
returns text[]
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v public.products;
begin
  if not public.is_admin() then
    perform public.app_error('FORBIDDEN');
  end if;
  select * into v from public.products where id = p_id;
  if not found then
    perform public.app_error('NOT_FOUND');
  end if;
  return public.product_missing_fields(v);
end;
$$;

revoke execute on function public.slugify(text) from public, anon;
revoke execute on function public.unique_product_slug(text, uuid) from public, anon, authenticated;
revoke execute on function public.admin_save_product(uuid, jsonb) from public, anon;
revoke execute on function public.admin_set_product_status(uuid, text) from public, anon;
revoke execute on function public.admin_duplicate_product(uuid) from public, anon;
revoke execute on function public.admin_product_missing(uuid) from public, anon;
grant execute on function public.admin_save_product(uuid, jsonb) to authenticated;
grant execute on function public.admin_set_product_status(uuid, text) to authenticated;
grant execute on function public.admin_duplicate_product(uuid) to authenticated;
grant execute on function public.admin_product_missing(uuid) to authenticated;

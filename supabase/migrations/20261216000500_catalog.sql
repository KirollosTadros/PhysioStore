-- Catalogue listing and search (CAT-4, CAT-5, SRC-1..SRC-4).
-- SECURITY INVOKER: row level security still applies, and only published
-- products are ever returned.

create or replace function public.catalog_products(
  p_q text default null,
  p_category text default null,
  p_body_part text default null,
  p_brand text default null,
  p_min integer default null,
  p_max integer default null,
  p_sort text default 'newest',
  p_limit integer default 24,
  p_offset integer default 0
)
returns jsonb
language plpgsql
stable
security invoker
set search_path = ''
as $$
declare
  v_q text := nullif(public.normalize_search(coalesce(p_q, '')), '');
  v_limit int := least(greatest(coalesce(p_limit, 24), 1), 48);
  v_offset int := greatest(coalesce(p_offset, 0), 0);
  v_result jsonb;
begin
  with matched as (
    select p.*,
      case when v_q is null then 0
           else greatest(
             case when p.search_text like '%' || v_q || '%' then 1.0 else 0 end,
             extensions.word_similarity(v_q, p.search_text))
      end as score
    from public.products p
    where p.status = 'published'
      and (v_q is null
           or p.search_text like '%' || v_q || '%'
           or extensions.word_similarity(v_q, p.search_text) >= 0.45)
      and (p_category is null or exists (
            select 1 from public.product_categories pc
            join public.categories c on c.id = pc.category_id
            left join public.categories parent on parent.id = c.parent_id
            where pc.product_id = p.id and (c.slug = p_category or parent.slug = p_category)))
      and (p_body_part is null or exists (
            select 1 from public.product_body_parts pb join public.body_parts b on b.id = pb.body_part_id
            where pb.product_id = p.id and b.slug = p_body_part))
      and (p_brand is null or exists (select 1 from public.brands br where br.id = p.brand_id and br.slug = p_brand))
      -- CAT-5: any overlap between the product's range and the chosen range.
      and (p_min is null or p.price_max >= p_min)
      and (p_max is null or p.price_min <= p_max)
  ),
  ranked as (
    select m.*, count(*) over () as total_count,
      row_number() over (order by
        case when p_sort = 'relevance' or (v_q is not null and coalesce(p_sort, 'relevance') = 'relevance') then m.score end desc nulls last,
        case when p_sort = 'price_asc' then m.price_min end asc,
        case when p_sort = 'price_desc' then m.price_max end desc,
        case when p_sort = 'name_en' then lower(m.name_en) end asc,
        case when p_sort = 'name_ar' then m.name_ar end asc,
        m.published_at desc nulls last, m.created_at desc, m.id) as rn
    from matched m
  ),
  page as (
    select * from ranked where rn > v_offset and rn <= v_offset + v_limit
  )
  select jsonb_build_object(
    'total', (select count(*) from matched),
    'items', coalesce((select jsonb_agg(jsonb_build_object(
        'id', c.id, 'slug', c.slug, 'nameAr', c.name_ar, 'nameEn', c.name_en,
        'shortAr', c.short_ar, 'shortEn', c.short_en,
        'priceMin', c.price_min, 'priceMax', c.price_max,
        'availability', c.availability, 'warrantyMonths', c.warranty_months,
        'brand', (select jsonb_build_object('name', b.name, 'slug', b.slug) from public.brands b where b.id = c.brand_id),
        'image', (select jsonb_build_object('path', i.path, 'altAr', i.alt_ar, 'altEn', i.alt_en)
                  from public.product_images i where i.product_id = c.id order by i.sort_order limit 1)
      ) order by c.rn) from page c), '[]'::jsonb)
  ) into v_result;

  return v_result;
end;
$$;

grant execute on function public.catalog_products(text, text, text, text, integer, integer, text, integer, integer) to anon, authenticated;

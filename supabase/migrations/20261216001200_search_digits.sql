-- D9: Arabic pages show Arabic-Indic digits, so people may also type them in
-- search. Map Arabic-Indic (٠-٩) and Persian (۰-۹) digits to 0-9 before the
-- existing letter normalisation, then recompute the stored search text.
create or replace function public.normalize_search(input text)
returns text
language sql
immutable
parallel safe
set search_path = ''
as $$
  select trim(regexp_replace(
    translate(
      regexp_replace(
        lower(translate(coalesce(input, ''), '٠١٢٣٤٥٦٧٨٩۰۱۲۳۴۵۶۷۸۹', '01234567890123456789')),
        '[ً-ٰٟـ]', '', 'g'
      ),
      'أإآٱةى',
      'ااااهي'
    ),
    '\s+', ' ', 'g'
  ));
$$;

-- The product trigger rebuilds search_text on any update.
update public.products set search_text = search_text;

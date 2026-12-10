begin;

-- Prepare display keys at import time. The general text index still includes the source aliases.
alter table public.nutrition_catalog
  add column search_name_key text generated always as (app_private.catalog_search_key(name)) stored,
  add column search_display_key text generated always as (
    app_private.catalog_search_key(name || ' ' || variant)
  ) stored,
  add column search_display_terms tsvector generated always as (
    to_tsvector('simple'::regconfig, app_private.catalog_search_key(name || ' ' || variant))
  ) stored;
create index nutrition_catalog_published_display_terms on public.nutrition_catalog
  using gin (search_display_terms) where published;
create index nutrition_catalog_published_browse on public.nutrition_catalog (owner_user_id, name, variant, id)
  where published;

create or replace function app_private.ranked_nutrition_catalog(p_query text, p_private boolean)
returns table (id uuid, relevance int, extra_name_words int, accented_match boolean, approximate boolean)
language plpgsql stable security invoker set search_path = '' as $$
declare
  v_raw text := lower(normalize(btrim(left(coalesce(p_query, ''), 100))));
  v_key text := app_private.catalog_search_key(v_raw);
  v_alternate text := ' ' || v_key || ' ';
  v_owner uuid := case when p_private then auth.uid() end;
begin
  if p_private is null or (p_private and v_owner is null) then return; end if;
  if v_raw = '' then
    return query select c.id, 0, 0, false, false from public.nutrition_catalog c
      where c.published and c.owner_user_id is not distinct from v_owner;
    return;
  end if;
  if v_key = '' then return; end if;

  -- Keep the original wording as well so a source's regional name can still match directly.
  v_alternate := replace(v_alternate, ' lon ', ' heo ');
  v_alternate := replace(v_alternate, ' ngo ', ' bap ');
  v_alternate := replace(v_alternate, ' dau phu ', ' dau hu ');
  v_alternate := replace(v_alternate, ' lac ', ' dau phong ');
  v_alternate := replace(v_alternate, ' dua chuot ', ' dua leo ');
  v_alternate := replace(v_alternate, ' rau chan vit ', ' cai bo xoi ');
  v_alternate := replace(v_alternate, ' khong da ', ' bo da ');
  v_alternate := btrim(v_alternate);

  return query
    with query_forms as (
      select distinct key from unnest(array[v_key, v_alternate]) q(key)
    ), queries as (
      select q.key, count(*)::int as word_count,
        to_tsquery('simple'::regconfig, string_agg(t.word, ' & ')) as full_terms,
        to_tsquery('simple'::regconfig, string_agg(
          t.word || case when t.position = cardinality(string_to_array(q.key, ' '))
            and length(t.word) >= 3 then ':*' else '' end, ' & '
        )) as prefix_terms
      from query_forms q
      cross join lateral unnest(string_to_array(q.key, ' ')) with ordinality t(word, position)
      group by q.key
    ), candidates as (
      select c.id, c.name, c.variant, q.*,
        c.search_name_key as name_key, c.search_display_key as display_key,
        c.search_display_terms as display_terms, c.search_terms
      from queries q join public.nutrition_catalog c on c.search_terms @@ q.prefix_terms
      where c.published and c.owner_user_id is not distinct from v_owner
        -- “Ngô” means corn, including in names such as “bột ngô”.
        and (q.key = v_key or v_key !~ '(^| )ngo( |$)' or c.search_key !~ '(^| )bap (bo|heo)( |$)')
    ), ranked as (
      select c.id, case
        when c.name_key = c.key then 7
        when strpos(' ' || c.name_key || ' ', ' ' || c.key || ' ') > 0 then 6
        when to_tsvector('simple'::regconfig, c.name_key) @@ c.full_terms then 5
        when strpos(' ' || c.display_key || ' ', ' ' || c.key || ' ') > 0 then 4
        when c.display_terms @@ c.full_terms then 3
        when c.search_terms @@ c.full_terms then 2
        when c.display_terms @@ c.prefix_terms then 1
        else 0
      end as score,
      greatest(cardinality(string_to_array(c.name_key, ' ')) - c.word_count, 0) as extra,
      strpos(lower(normalize(c.name || ' ' || c.variant)), v_raw) > 0 as accented
      from candidates c
    )
    select distinct on (r.id) r.id, r.score, r.extra, r.accented, false from ranked r
      order by r.id, r.score desc, r.accented desc, r.extra;
  if found then return; end if;

  -- Only offer suggestions if a literal search returned nothing. Keep every other
  -- word and compare against the Vietnamese display fields, never English aliases.
  return query
    with typo_candidates as (
      select distinct t.word, to_tsquery('simple'::regconfig, left(t.word, 1) || ':*') as first_letter, (
        select plainto_tsquery('simple'::regconfig, string_agg(o.word, ' '))
        from unnest(string_to_array(q.key, ' ')) with ordinality o(word, position)
        where o.position <> t.position
      ) as required_terms
      from (select distinct key from unnest(array[v_key, v_alternate]) q(key)) q
      cross join lateral unnest(string_to_array(q.key, ' ')) with ordinality t(word, position)
      where length(t.word) between (case when q.key like '% %' then 4 else 5 end) and 24
        and t.word not in ('song', 'chin', 'luoc', 'rang', 'nuong', 'chien', 'dong',
          'khong', 'muoi', 'duong', 'trang', 'den', 'vang', 'xanh')
    ), suggestions as (
      select distinct c.id, cardinality(string_to_array(c.search_name_key, ' ')) as name_length
      from typo_candidates t
      join public.nutrition_catalog c on c.search_display_terms @@
        coalesce(t.required_terms && t.first_letter, t.first_letter)
      where c.published and c.owner_user_id is not distinct from v_owner
        and exists (
          select from unnest(tsvector_to_array(c.search_display_terms)) w(word)
          where app_private.catalog_one_typo(w.word, t.word)
        )
    )
    select s.id, 0, s.name_length, false, true from suggestions s;
end;
$$;

create or replace function public.search_nutrition_catalog_page(p_query text, p_private boolean, p_offset int)
returns jsonb
language plpgsql stable security invoker set search_path = '' as $$
declare
  v_offset int := greatest(p_offset, 0);
  v_owner uuid := case when p_private then auth.uid() end;
  v_internal_fields text[] := array['search_name_key', 'search_display_key', 'search_display_terms'];
  v_result jsonb;
begin
  if btrim(left(coalesce(p_query, ''), 100)) = '' then
    -- Browsing has no relevance score. Read the requested range in index order.
    with visible as not materialized (
      select c.* from public.nutrition_catalog c
        where c.published and (
          (not p_private and c.owner_user_id is null) or
          (p_private and c.owner_user_id = v_owner)
        )
    ), page as (
      select c.* from visible c order by c.name, c.variant, c.id limit 24 offset v_offset
    )
    select jsonb_build_object(
      'items', coalesce((
        select jsonb_agg(to_jsonb(p) - v_internal_fields order by p.name, p.variant, p.id)
        from page p
      ), '[]'::jsonb),
      'total', (select count(*) from visible),
      'approximate', false
    ) into v_result;
    return v_result;
  end if;

  with matches as materialized (
    select * from app_private.ranked_nutrition_catalog(p_query, p_private)
  ), page as (
    select m.relevance, m.accented_match, m.extra_name_words, c.name, c.variant, c.id
    from matches m join public.nutrition_catalog c on c.id = m.id
    order by m.relevance desc, m.accented_match desc, m.extra_name_words, c.name, c.variant, c.id
    limit 24 offset v_offset
  )
  select jsonb_build_object(
    'items', coalesce((
      select jsonb_agg(to_jsonb(c) - v_internal_fields order by p.relevance desc,
        p.accented_match desc, p.extra_name_words, p.name, p.variant, p.id)
      from page p join public.nutrition_catalog c on c.id = p.id
    ), '[]'::jsonb),
    'total', count(*),
    'approximate', coalesce(bool_or(m.approximate), false)
  ) into v_result from matches m;
  return v_result;
end;
$$;

commit;

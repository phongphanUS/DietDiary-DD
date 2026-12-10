begin;

-- Compare normalized words for a single slip: insertion, deletion, substitution or transposition.
create function app_private.catalog_one_typo(p_word text, p_term text) returns boolean
language plpgsql immutable strict security invoker set search_path = '' as $$
declare
  v_first_difference int := 1;
  v_word_length int := length(p_word);
  v_term_length int := length(p_term);
  v_word_tail text;
  v_term_tail text;
begin
  if p_word = p_term or abs(v_word_length - v_term_length) > 1
    or left(p_word, 1) <> left(p_term, 1) then
    return false;
  end if;
  while v_first_difference <= least(v_word_length, v_term_length)
    and substr(p_word, v_first_difference, 1) = substr(p_term, v_first_difference, 1) loop
    v_first_difference := v_first_difference + 1;
  end loop;
  v_word_tail := substr(p_word, v_first_difference);
  v_term_tail := substr(p_term, v_first_difference);
  if v_word_length > v_term_length then return substr(v_word_tail, 2) = v_term_tail; end if;
  if v_term_length > v_word_length then return v_word_tail = substr(v_term_tail, 2); end if;
  return substr(v_word_tail, 2) = substr(v_term_tail, 2) or (
    left(v_word_tail, 2) = reverse(left(v_term_tail, 2)) and
    substr(v_word_tail, 3) = substr(v_term_tail, 3)
  );
end;
$$;

create function app_private.ranked_nutrition_catalog(p_query text, p_private boolean)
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
        app_private.catalog_search_key(c.name) as name_key,
        app_private.catalog_search_key(c.name || ' ' || c.variant) as display_key,
        c.search_terms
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
        when to_tsvector('simple'::regconfig, c.display_key) @@ c.full_terms then 3
        when c.search_terms @@ c.full_terms then 2
        when to_tsvector('simple'::regconfig, c.display_key) @@ c.prefix_terms then 1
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
      select distinct t.word, (
        select plainto_tsquery('simple'::regconfig, string_agg(o.word, ' '))
        from unnest(string_to_array(q.key, ' ')) with ordinality o(word, position)
        where o.position <> t.position
      ) as required_terms
      from (select distinct key from unnest(array[v_key, v_alternate]) q(key)) q
      cross join lateral unnest(string_to_array(q.key, ' ')) with ordinality t(word, position)
      where length(t.word) between (case when q.key like '% %' then 4 else 5 end) and 24
        and t.word not in ('song', 'chin', 'luoc', 'rang', 'nuong', 'chien', 'dong',
          'khong', 'muoi', 'duong', 'trang', 'den', 'vang', 'xanh')
    ), visible as materialized (
      select c.id, to_tsvector('simple'::regconfig,
        app_private.catalog_search_key(c.name || ' ' || c.variant)) as words,
        cardinality(string_to_array(app_private.catalog_search_key(c.name), ' ')) as name_length
      from public.nutrition_catalog c
      where c.published and c.owner_user_id is not distinct from v_owner
    )
    select c.id, 0, c.name_length, false, true from visible c
    where exists (
      select from typo_candidates t
      where (t.required_terms is null or c.words @@ t.required_terms)
        and exists (
          select from unnest(tsvector_to_array(c.words)) w(word)
          where app_private.catalog_one_typo(w.word, t.word)
        )
    );
end;
$$;

create function public.search_nutrition_catalog_page(p_query text, p_private boolean, p_offset int)
returns jsonb
language sql stable security invoker set search_path = '' as $$
  with matches as materialized (
    select * from app_private.ranked_nutrition_catalog(p_query, p_private)
  ), page as (
    select to_jsonb(c) as item, m.relevance, m.accented_match, m.extra_name_words,
      c.name, c.variant, c.id
    from matches m join public.nutrition_catalog c on c.id = m.id
    order by m.relevance desc, m.accented_match desc, m.extra_name_words, c.name, c.variant, c.id
    limit 24 offset greatest(p_offset, 0)
  )
  select jsonb_build_object(
    'items', coalesce((
      select jsonb_agg(p.item order by p.relevance desc, p.accented_match desc, p.extra_name_words,
        p.name, p.variant, p.id) from page p
    ), '[]'::jsonb),
    'total', count(*),
    'approximate', coalesce(bool_or(m.approximate), false)
  ) from matches m;
$$;

-- Older clients still receive a flat first page and cannot label typo suggestions.
create or replace function public.search_nutrition_catalog(p_query text, p_private boolean)
returns setof public.nutrition_catalog
language sql stable security invoker set search_path = '' as $$
  select c.* from app_private.ranked_nutrition_catalog(p_query, p_private) m
    join public.nutrition_catalog c on c.id = m.id
  where not m.approximate
  order by m.relevance desc, m.accented_match desc, m.extra_name_words, c.name, c.variant, c.id
  limit 24;
$$;

revoke all on function app_private.catalog_one_typo(text, text) from public, anon, authenticated;
revoke all on function app_private.ranked_nutrition_catalog(text, boolean) from public, anon, authenticated;
revoke all on function public.search_nutrition_catalog_page(text, boolean, int) from public, anon, authenticated;
grant execute on function app_private.catalog_one_typo(text, text) to authenticated;
grant execute on function app_private.ranked_nutrition_catalog(text, boolean) to authenticated;
grant execute on function public.search_nutrition_catalog_page(text, boolean, int) to authenticated;

commit;

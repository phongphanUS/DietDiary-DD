begin;

create function app_private.catalog_search_key(p_text text) returns text
language sql immutable security invoker set search_path = '' as $$
  select btrim(regexp_replace(regexp_replace(
    lower(translate(normalize(p_text, NFD), 'đĐ', 'dD')), U&'[\0300-\036f]', '', 'g'
  ), '[^a-z0-9]+', ' ', 'g'));
$$;
revoke all on function app_private.catalog_search_key(text) from public, anon, authenticated;

create table public.nutrition_catalog (
  id uuid primary key default gen_random_uuid(),
  source_food_id text not null unique check (source_food_id ~ '^[0-9]{1,16}$'),
  source_description text not null check (length(btrim(source_description)) between 1 and 400),
  source_url text generated always as (
    'https://fdc.nal.usda.gov/food-details/' || source_food_id || '/nutrients'
  ) stored,
  name text not null check (length(btrim(name)) between 1 and 100),
  variant text not null check (length(btrim(variant)) between 1 and 100),
  aliases text not null default '' check (length(aliases) <= 300),
  basis_quantity numeric not null check (basis_quantity > 0 and basis_quantity <= 1000000),
  basis_unit text not null check (basis_unit in ('g', 'ml', 'serving')),
  serving_label text not null default '' check (length(serving_label) <= 100),
  nutrition jsonb not null check (app_private.complete_diary_nutrition(nutrition)),
  estimate_note text not null default '' check (length(estimate_note) <= 400),
  published boolean not null default false,
  version integer not null default 1 check (version > 0),
  search_key text generated always as (
    app_private.catalog_search_key(name || ' ' || variant || ' ' || aliases)
  ) stored,
  search_terms tsvector generated always as (
    to_tsvector('simple'::regconfig, app_private.catalog_search_key(name || ' ' || variant || ' ' || aliases))
  ) stored,
  check (basis_unit <> 'serving' or (length(btrim(serving_label)) > 0 and length(btrim(estimate_note)) > 0))
);
create index nutrition_catalog_published_terms
  on public.nutrition_catalog using gin (search_terms) where published;
alter table public.nutrition_catalog enable row level security;
revoke all on public.nutrition_catalog from public, anon, authenticated;
grant select on public.nutrition_catalog to authenticated;
create policy read_published_catalog on public.nutrition_catalog for select to authenticated
  using (published and (select app_private.is_google_user()));

alter table public.foods add column catalog_origin jsonb;
-- Narrow the legacy table-wide INSERT so clients cannot claim source provenance.
revoke insert on public.foods from public, anon, authenticated;
grant insert (id, user_id, name, basis_quantity, basis_unit, serving_label, kcal, protein_g,
  carbs_g, fat_g, description, icon, source_kind, archived, photo_path, servings)
  on public.foods to authenticated;

create function public.search_nutrition_catalog(p_query text) returns setof public.nutrition_catalog
language plpgsql stable security invoker set search_path = '' as $$
declare
  v_text text := app_private.catalog_search_key(left(coalesce(p_query, ''), 100));
  v_query tsquery;
begin
  if v_text = '' then
    if btrim(coalesce(p_query, '')) <> '' then return; end if;
    return query select c.* from public.nutrition_catalog c where c.published order by c.name, c.id limit 24;
    return;
  end if;
  select to_tsquery('simple'::regconfig, string_agg(token || ':*', ' & '))
    into v_query from unnest(string_to_array(v_text, ' ')) as terms(token);
  return query select c.* from public.nutrition_catalog c
    where c.published and c.search_terms @@ v_query
    order by (c.search_key like v_text || '%') desc, c.name, c.id limit 24;
end;
$$;
revoke all on function public.search_nutrition_catalog(text) from public, anon, authenticated;
-- The invoker RPC needs the pure normalizer. Catalog writes remain restricted.
grant execute on function app_private.catalog_search_key(text) to authenticated;
grant execute on function public.search_nutrition_catalog(text) to authenticated;

create function app_private.import_nutrition_catalog(p_items jsonb)
returns table (source_food_id text, result text, detail text)
language plpgsql security invoker set search_path = '' as $$
declare
  v_item jsonb;
  v_version integer;
begin
  if jsonb_typeof(p_items) is distinct from 'array' then
    raise exception 'Expected a JSON array' using errcode = '22023';
  end if;
  if jsonb_array_length(p_items) not between 1 and 1000 then
    raise exception 'Expected 1 to 1000 catalog records' using errcode = '22023';
  end if;
  for v_item in select value from jsonb_array_elements(p_items) loop
    source_food_id := v_item->>'source_food_id';
    detail := null;
    v_version := null;
    begin
      if jsonb_typeof(v_item->'basis_quantity') is distinct from 'number'
        or jsonb_typeof(v_item->'published') is distinct from 'boolean'
        or app_private.complete_diary_nutrition(v_item->'nutrition') is distinct from true
        or (v_item->>'basis_quantity')::double precision <= 0 then
        raise exception 'Basis, publication flag and all four nutrients must be supplied' using errcode = '22023';
      end if;
      insert into public.nutrition_catalog as c (
        source_food_id, source_description, name, variant, aliases, basis_quantity,
        basis_unit, serving_label, nutrition, estimate_note, published
      ) values (
        v_item->>'source_food_id', v_item->>'source_description', v_item->>'name', v_item->>'variant',
        coalesce(v_item->>'aliases', ''), (v_item->>'basis_quantity')::numeric, v_item->>'basis_unit',
        coalesce(v_item->>'serving_label', ''), v_item->'nutrition',
        coalesce(v_item->>'estimate_note', ''), (v_item->>'published')::boolean
      ) on conflict on constraint nutrition_catalog_source_food_id_key do update set
        source_description = excluded.source_description, name = excluded.name, variant = excluded.variant,
        aliases = excluded.aliases, basis_quantity = excluded.basis_quantity, basis_unit = excluded.basis_unit,
        serving_label = excluded.serving_label, nutrition = excluded.nutrition,
        estimate_note = excluded.estimate_note, published = excluded.published, version = c.version + 1
      where (c.source_description, c.name, c.variant, c.aliases, c.basis_quantity, c.basis_unit,
        c.serving_label, c.nutrition, c.estimate_note, c.published)
        is distinct from (excluded.source_description, excluded.name, excluded.variant, excluded.aliases,
        excluded.basis_quantity, excluded.basis_unit, excluded.serving_label, excluded.nutrition,
        excluded.estimate_note, excluded.published)
      returning c.version into v_version;
      result := case when v_version is null then 'unchanged' when v_version = 1 then 'inserted' else 'updated' end;
    exception when data_exception or integrity_constraint_violation then
      result := 'rejected';
      detail := sqlerrm;
    end;
    return next;
  end loop;
end;
$$;
revoke all on function app_private.import_nutrition_catalog(jsonb) from public, anon, authenticated;

create function app_private.catalog_origin(p_item public.nutrition_catalog) returns jsonb
language sql stable security invoker set search_path = '' as $$
  select jsonb_build_object(
    'id', p_item.id, 'version', p_item.version, 'name', p_item.name, 'variant', p_item.variant,
    'sourceFoodId', p_item.source_food_id, 'sourceUrl', p_item.source_url,
    'sourceDescription', p_item.source_description, 'estimateNote', p_item.estimate_note
  );
$$;
revoke all on function app_private.catalog_origin(public.nutrition_catalog) from public, anon, authenticated;

create function app_private.lock_catalog_operation(p_id uuid, p_catalog_id uuid, p_version integer) returns uuid
language plpgsql security invoker set search_path = '' as $$
declare v_user uuid := auth.uid();
begin
  if v_user is null or not app_private.is_google_user() then
    raise exception 'Google account required' using errcode = '42501';
  end if;
  if p_id is null or p_catalog_id is null or p_version is null or p_version < 1 then
    raise exception 'Invalid catalog operation' using errcode = '22023';
  end if;
  perform pg_advisory_xact_lock(hashtextextended(v_user::text || p_id::text, 0));
  return v_user;
end;
$$;
revoke all on function app_private.lock_catalog_operation(uuid, uuid, integer) from public, anon, authenticated;

create function app_private.catalog_for_operation(p_catalog_id uuid, p_version integer)
returns public.nutrition_catalog
language plpgsql security invoker set search_path = '' as $$
declare v_item public.nutrition_catalog%rowtype;
begin
  select * into v_item from public.nutrition_catalog
    where id = p_catalog_id and published for share;
  if not found or v_item.version <> p_version then
    raise exception 'Catalog item has changed or is unavailable' using errcode = 'P0002';
  end if;
  return v_item;
end;
$$;
revoke all on function app_private.catalog_for_operation(uuid, integer) from public, anon, authenticated;

create function public.clone_catalog_food(p_id uuid, p_catalog_id uuid, p_version integer)
returns public.foods
language plpgsql security definer set search_path = '' as $$
declare
  v_user uuid := app_private.lock_catalog_operation(p_id, p_catalog_id, p_version);
  v_item public.nutrition_catalog%rowtype;
  v_food public.foods%rowtype;
begin
  select * into v_food from public.foods where id = p_id and user_id = v_user;
  if not found then
    v_item := app_private.catalog_for_operation(p_catalog_id, p_version);
    insert into public.foods (
      id, user_id, name, basis_quantity, basis_unit, serving_label, kcal, protein_g, carbs_g, fat_g, catalog_origin
    ) values (
      p_id, v_user, v_item.name, v_item.basis_quantity, v_item.basis_unit, v_item.serving_label,
      (v_item.nutrition->>'kcal')::numeric, (v_item.nutrition->>'protein')::numeric,
      (v_item.nutrition->>'carbs')::numeric, (v_item.nutrition->>'fat')::numeric, app_private.catalog_origin(v_item)
    ) on conflict (id) do nothing;
    select * into v_food from public.foods where id = p_id and user_id = v_user;
  end if;
  if not found or (v_food.catalog_origin->>'id') is distinct from p_catalog_id::text
    or (v_food.catalog_origin->>'version') is distinct from p_version::text then
    raise exception 'Personal food ID conflict' using errcode = '40001';
  end if;
  return v_food;
end;
$$;
revoke all on function public.clone_catalog_food(uuid, uuid, integer) from public, anon, authenticated;
grant execute on function public.clone_catalog_food(uuid, uuid, integer) to authenticated;

create function public.add_catalog_diary_entry(
  p_id uuid, p_catalog_id uuid, p_version integer, p_date date, p_quantity numeric, p_unit text
) returns public.diary_entries
language plpgsql security definer set search_path = '' as $$
declare
  v_user uuid := app_private.lock_catalog_operation(p_id, p_catalog_id, p_version);
  v_item public.nutrition_catalog%rowtype;
  v_entry public.diary_entries%rowtype;
begin
  select * into v_entry from public.diary_entries where id = p_id and user_id = v_user;
  if found then
    if v_entry.food_id is not null or v_entry.diary_date is distinct from p_date
      or v_entry.quantity is distinct from p_quantity
      or (v_entry.snapshot->>'basisUnit') is distinct from p_unit
      or (v_entry.snapshot->'catalogOrigin'->>'id') is distinct from p_catalog_id::text
      or (v_entry.snapshot->'catalogOrigin'->>'version') is distinct from p_version::text then
      raise exception 'Entry ID conflict' using errcode = '40001';
    end if;
    return v_entry;
  end if;
  v_item := app_private.catalog_for_operation(p_catalog_id, p_version);
  return app_private.insert_unlinked_entry(p_id, p_date, p_quantity, p_unit, v_item.name,
    v_item.basis_quantity, v_item.basis_unit, v_item.serving_label,
    v_item.nutrition, app_private.catalog_origin(v_item));
end;
$$;
revoke all on function public.add_catalog_diary_entry(uuid, uuid, integer, date, numeric, text)
  from public, anon, authenticated;
grant execute on function public.add_catalog_diary_entry(uuid, uuid, integer, date, numeric, text)
  to authenticated;
commit;

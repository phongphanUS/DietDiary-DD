begin;

create table app_private.nutrition_catalog_access (
  user_id uuid primary key references auth.users(id) on delete cascade
);
alter table app_private.nutrition_catalog_access enable row level security;
revoke all on app_private.nutrition_catalog_access from public, anon, authenticated;

create function app_private.has_private_nutrition_catalog() returns boolean
language sql stable security definer set search_path = '' as $$
  select (select app_private.is_google_user()) and exists (
    select 1 from app_private.nutrition_catalog_access
    where user_id = (select auth.uid())
  );
$$;
revoke all on function app_private.has_private_nutrition_catalog() from public, anon, authenticated;
grant execute on function app_private.has_private_nutrition_catalog() to authenticated;

create function public.has_private_nutrition_catalog() returns boolean
language sql stable security invoker set search_path = '' as $$
  select app_private.has_private_nutrition_catalog();
$$;
revoke all on function public.has_private_nutrition_catalog() from public, anon, authenticated;
grant execute on function public.has_private_nutrition_catalog() to authenticated;

alter table public.nutrition_catalog
  add column owner_user_id uuid references auth.users(id) on delete cascade,
  add column source_provider text not null default 'usda',
  add column source_reference_url text,
  drop constraint nutrition_catalog_source_food_id_check,
  drop constraint nutrition_catalog_source_food_id_key,
  add constraint nutrition_catalog_source_food_id_key
    unique nulls not distinct (source_provider, source_food_id, owner_user_id),
  add constraint nutrition_catalog_source_scope check (
    (
      source_provider = 'usda' and owner_user_id is null and source_reference_url is null
        and source_food_id ~ '^[0-9]{1,16}$'
    ) or (
      source_provider = 'nin' and owner_user_id is not null
        and source_food_id ~ '^[A-Za-z0-9][A-Za-z0-9._-]{0,79}$'
        and (source_reference_url ~ '^https://(chuyentrang\.)?viendinhduong\.vn/[A-Za-z0-9_%./()+,=@?&;!~#-]+$') is true
        and length(source_reference_url) <= 500
    )
  );

alter table public.nutrition_catalog alter column source_url set expression as (
  case when source_provider = 'usda'
    then 'https://fdc.nal.usda.gov/food-details/' || source_food_id || '/nutrients'
    else source_reference_url
  end
);
create index nutrition_catalog_owner_user_id on public.nutrition_catalog (owner_user_id)
  where owner_user_id is not null;

alter policy read_published_catalog on public.nutrition_catalog
  using (published and (
    (owner_user_id is null and (select app_private.is_google_user()))
    or (owner_user_id = (select auth.uid()) and (select app_private.has_private_nutrition_catalog()))
  ));

create function public.search_nutrition_catalog(p_query text, p_private boolean)
returns setof public.nutrition_catalog
language plpgsql stable security invoker set search_path = '' as $$
declare
  v_text text := app_private.catalog_search_key(left(coalesce(p_query, ''), 100));
  v_query tsquery;
  v_owner uuid := case when p_private then auth.uid() end;
begin
  if p_private is null or (p_private and v_owner is null) then return; end if;
  if v_text = '' then
    if btrim(coalesce(p_query, '')) <> '' then return; end if;
    return query select c.* from public.nutrition_catalog c
      where c.published and c.owner_user_id is not distinct from v_owner
      order by c.name, c.id limit 24;
    return;
  end if;
  select to_tsquery('simple'::regconfig, string_agg(token || ':*', ' & '))
    into v_query from unnest(string_to_array(v_text, ' ')) as terms(token);
  return query select c.* from public.nutrition_catalog c
    where c.published and c.owner_user_id is not distinct from v_owner and c.search_terms @@ v_query
    order by (c.search_key like v_text || '%') desc, c.name, c.id limit 24;
end;
$$;
revoke all on function public.search_nutrition_catalog(text, boolean) from public, anon, authenticated;
grant execute on function public.search_nutrition_catalog(text, boolean) to authenticated;

-- Keep the one-argument RPC on the shared USDA catalog for installed clients.
create or replace function public.search_nutrition_catalog(p_query text)
returns setof public.nutrition_catalog
language sql stable security invoker set search_path = '' as $$
  select * from public.search_nutrition_catalog(p_query, false);
$$;

create function app_private.import_nutrition_catalog(p_items jsonb, p_owner_user_id uuid)
returns table (source_food_id text, result text, detail text)
language plpgsql security invoker set search_path = '' as $$
declare
  v_item jsonb;
  v_version integer;
  v_provider text := case when p_owner_user_id is null then 'usda' else 'nin' end;
begin
  if p_owner_user_id is not null and not exists (
    select 1 from app_private.nutrition_catalog_access where user_id = p_owner_user_id
  ) then
    raise exception 'Private catalog access must be granted before importing' using errcode = '42501';
  end if;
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
        owner_user_id, source_provider, source_food_id, source_reference_url,
        source_description, name, variant, aliases, basis_quantity,
        basis_unit, serving_label, nutrition, estimate_note, published
      ) values (
        p_owner_user_id, v_provider, v_item->>'source_food_id', v_item->>'source_reference_url',
        v_item->>'source_description', v_item->>'name', v_item->>'variant',
        coalesce(v_item->>'aliases', ''), (v_item->>'basis_quantity')::numeric, v_item->>'basis_unit',
        coalesce(v_item->>'serving_label', ''), v_item->'nutrition',
        coalesce(v_item->>'estimate_note', ''), (v_item->>'published')::boolean
      ) on conflict on constraint nutrition_catalog_source_food_id_key do update set
        source_reference_url = excluded.source_reference_url, source_description = excluded.source_description,
        name = excluded.name, variant = excluded.variant, aliases = excluded.aliases,
        basis_quantity = excluded.basis_quantity, basis_unit = excluded.basis_unit,
        serving_label = excluded.serving_label, nutrition = excluded.nutrition,
        estimate_note = excluded.estimate_note, published = excluded.published, version = c.version + 1
      where (c.source_reference_url, c.source_description, c.name, c.variant, c.aliases, c.basis_quantity,
        c.basis_unit, c.serving_label, c.nutrition, c.estimate_note, c.published)
        is distinct from (excluded.source_reference_url, excluded.source_description, excluded.name,
        excluded.variant, excluded.aliases, excluded.basis_quantity, excluded.basis_unit,
        excluded.serving_label, excluded.nutrition, excluded.estimate_note, excluded.published)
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
revoke all on function app_private.import_nutrition_catalog(jsonb, uuid) from public, anon, authenticated;

create or replace function app_private.import_nutrition_catalog(p_items jsonb)
returns table (source_food_id text, result text, detail text)
language sql security invoker set search_path = '' as $$
  select * from app_private.import_nutrition_catalog(p_items, null);
$$;

create or replace function app_private.catalog_origin(p_item public.nutrition_catalog) returns jsonb
language sql stable security invoker set search_path = '' as $$
  select jsonb_build_object(
    'id', p_item.id, 'version', p_item.version, 'name', p_item.name, 'variant', p_item.variant,
    'sourceFoodId', p_item.source_food_id, 'sourceUrl', p_item.source_url,
    'sourceDescription', p_item.source_description, 'estimateNote', p_item.estimate_note,
    'sourceProvider', p_item.source_provider
  );
$$;

-- The two write RPCs run as definer. Check the requester even when RLS is bypassed.
create or replace function app_private.catalog_for_operation(p_catalog_id uuid, p_version integer)
returns public.nutrition_catalog
language plpgsql security invoker set search_path = '' as $$
declare v_item public.nutrition_catalog%rowtype;
begin
  select * into v_item from public.nutrition_catalog
    where id = p_catalog_id and published and (
      owner_user_id is null or (
        owner_user_id = (select auth.uid()) and (select app_private.has_private_nutrition_catalog())
      )
    ) for share;
  if not found or v_item.version <> p_version then
    raise exception 'Catalog item has changed or is unavailable' using errcode = 'P0002';
  end if;
  return v_item;
end;
$$;

commit;

begin;

alter table public.diary_entries alter column food_id drop not null;
-- A caller can still insert linked rows. Only the RPC may supply a snapshot.
revoke insert on public.diary_entries from public, anon, authenticated;
grant insert (id, user_id, food_id, diary_date, quantity) on public.diary_entries to authenticated;

create function app_private.complete_diary_nutrition(p_nutrition jsonb) returns boolean
language sql immutable security invoker set search_path = '' as $$
  select jsonb_typeof(p_nutrition) = 'object'
    and not exists (
      select 1 from unnest(array['kcal', 'protein', 'carbs', 'fat']) as nutrient(key)
      where case when jsonb_typeof(p_nutrition->nutrient.key) = 'number'
        then (p_nutrition->>nutrient.key)::numeric not between 0 and 1000000000
        else true end
    );
$$;
revoke all on function app_private.complete_diary_nutrition(jsonb) from public, anon, authenticated;

create or replace function app_private.entry_snapshot() returns trigger
language plpgsql security invoker set search_path = '' as $$
declare
  f public.foods%rowtype;
  v_factor double precision;
begin
  if tg_op = 'UPDATE' then
    if new.food_id is distinct from old.food_id then
      raise exception 'Changing diary food requires a new entry';
    end if;
    new.snapshot := old.snapshot;
  elsif new.food_id is not null then
    select * into f from public.foods where id = new.food_id and user_id = new.user_id and not archived;
    if not found then raise exception 'Food unavailable or not owned by caller' using errcode = '42501'; end if;
    new.snapshot := jsonb_build_object(
      'id', f.id, 'name', f.name, 'basisQuantity', f.basis_quantity, 'basisUnit', f.basis_unit,
      'servingLabel', f.serving_label, 'servings', f.servings,
      'nutrition', jsonb_build_object('kcal', f.kcal, 'protein', f.protein_g, 'carbs', f.carbs_g, 'fat', f.fat_g),
      'description', f.description, 'icon', f.icon, 'source', f.source_kind, 'archived', false);
  end if;
  if new.food_id is null then
    if new.snapshot is null then
      raise exception 'Use the RPC for unlinked diary entries' using errcode = '42501';
    end if;
    if new.diary_date not between date '0001-01-01' and date '9999-12-31'
      or new.quantity not between 0 and 1000000 or new.quantity = 0 then
      raise exception 'Invalid diary date or quantity' using errcode = '22023';
    end if;
    -- Reject values that cannot be used by clients' floating-point calculation.
    v_factor := new.quantity::double precision / (new.snapshot->>'basisQuantity')::double precision;
    perform (new.snapshot->'nutrition'->>key)::double precision * v_factor
    from unnest(array['kcal', 'protein', 'carbs', 'fat']) as nutrient(key);
  end if;
  return new;
end;
$$;

create function app_private.insert_unlinked_entry(
  p_id uuid, p_date date, p_quantity numeric, p_unit text,
  p_name text, p_basis_quantity numeric, p_basis_unit text, p_serving_label text,
  p_nutrition jsonb, p_catalog_origin jsonb
) returns public.diary_entries
language plpgsql security invoker set search_path = '' as $$
declare
  v_user uuid := auth.uid();
  v_snapshot jsonb;
  v_entry public.diary_entries%rowtype;
begin
  if v_user is null or not app_private.is_google_user() then
    raise exception 'Google account required' using errcode = '42501';
  end if;
  if p_id is null or p_date is null or p_quantity is null or p_name is null
    or length(btrim(p_name)) not between 1 and 100
    or p_basis_quantity is null or p_basis_quantity <= 0 or p_basis_quantity > 1000000
    or p_basis_unit is null or p_basis_unit not in ('g', 'ml', 'serving')
    or p_unit is distinct from p_basis_unit
    or p_serving_label is null or length(p_serving_label) > 100
    or (p_basis_unit = 'serving' and length(btrim(p_serving_label)) = 0)
    or app_private.complete_diary_nutrition(p_nutrition) is distinct from true then
    raise exception 'Invalid diary fields; kcal, protein, carbs and fat are required' using errcode = '22023';
  end if;
  v_snapshot := jsonb_strip_nulls(jsonb_build_object(
    'id', p_id, 'name', btrim(p_name), 'basisQuantity', p_basis_quantity,
    'basisUnit', p_basis_unit, 'servingLabel', p_serving_label,
    'nutrition', jsonb_build_object('kcal', p_nutrition->'kcal', 'protein', p_nutrition->'protein',
      'carbs', p_nutrition->'carbs', 'fat', p_nutrition->'fat'),
    'description', '', 'icon', 'leaf', 'source', 'manual', 'archived', false,
    'catalogOrigin', p_catalog_origin));
  insert into public.diary_entries (id, user_id, food_id, diary_date, quantity, snapshot)
    values (p_id, v_user, null, p_date, p_quantity, v_snapshot) on conflict (id) do nothing;
  select * into v_entry from public.diary_entries where id = p_id and user_id = v_user;
  if not found or v_entry.food_id is not null or v_entry.diary_date is distinct from p_date
    or v_entry.quantity is distinct from p_quantity or v_entry.snapshot is distinct from v_snapshot then
    raise exception 'Entry ID conflict' using errcode = '40001';
  end if;
  return v_entry;
end;
$$;
revoke all on function app_private.insert_unlinked_entry(uuid, date, numeric, text, text, numeric, text, text, jsonb, jsonb)
  from public, anon, authenticated;

create function public.add_direct_diary_entry(
  p_id uuid, p_date date, p_quantity numeric, p_unit text,
  p_name text, p_basis_quantity numeric, p_basis_unit text, p_serving_label text, p_nutrition jsonb
) returns public.diary_entries
language sql security definer set search_path = '' as $$
  select app_private.insert_unlinked_entry(p_id, p_date, p_quantity, p_unit, p_name,
    p_basis_quantity, p_basis_unit, p_serving_label, p_nutrition, null);
$$;
revoke all on function public.add_direct_diary_entry(uuid, date, numeric, text, text, numeric, text, text, jsonb)
  from public, anon, authenticated;
grant execute on function public.add_direct_diary_entry(uuid, date, numeric, text, text, numeric, text, text, jsonb)
  to authenticated;

-- Nullable food IDs must conflict with a linked batch retry.
create or replace function public.add_library_entries(p_items jsonb)
returns setof public.diary_entries
language plpgsql security invoker set search_path = '' as $$
declare
  v_user uuid := auth.uid();
  v_item jsonb;
  v_id uuid;
  v_food_id uuid;
  v_quantity numeric;
  v_date date;
  v_version integer;
  v_food public.foods%rowtype;
  v_entry public.diary_entries%rowtype;
begin
  if v_user is null or not app_private.is_google_user() then
    raise exception 'Google account required' using errcode = '42501';
  end if;
  if jsonb_typeof(p_items) is distinct from 'array' then
    raise exception 'Expected an array of diary items' using errcode = '22023';
  end if;
  if jsonb_array_length(p_items) not between 1 and 30 then
    raise exception 'Batch must contain 1 to 30 items' using errcode = '22023';
  end if;
  if (select count(distinct item->>'id') from jsonb_array_elements(p_items) item) <> jsonb_array_length(p_items) then
    raise exception 'Duplicate or missing item ID' using errcode = '22023';
  end if;
  if (select count(distinct item->>'diary_date') from jsonb_array_elements(p_items) item) <> 1 then
    raise exception 'Batch must use one diary date' using errcode = '22023';
  end if;
  -- A consistent lock order avoids deadlocks, and SHARE blocks source edits
  -- until the server has generated all nutritional snapshots.
  perform f.id from public.foods f
  where f.user_id = v_user and f.id in (
    select (item->>'food_id')::uuid from jsonb_array_elements(p_items) item
  ) order by f.id for share;
  for v_item in select value from jsonb_array_elements(p_items) loop
    if jsonb_typeof(v_item) is distinct from 'object'
      or jsonb_typeof(v_item->'quantity') is distinct from 'number'
      or jsonb_typeof(v_item->'food_version') is distinct from 'number'
      or jsonb_typeof(v_item->'id') is distinct from 'string'
      or jsonb_typeof(v_item->'food_id') is distinct from 'string'
      or jsonb_typeof(v_item->'diary_date') is distinct from 'string' then
      raise exception 'Invalid diary item fields' using errcode = '22023';
    end if;
    v_id := (v_item->>'id')::uuid;
    v_food_id := (v_item->>'food_id')::uuid;
    v_quantity := (v_item->>'quantity')::numeric;
    v_version := (v_item->>'food_version')::integer;
    if (v_item->>'diary_date') !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' then
      raise exception 'Invalid diary date' using errcode = '22023';
    end if;
    v_date := (v_item->>'diary_date')::date;
    if v_quantity <= 0 or v_quantity > 1000000 or v_version < 1 then
      raise exception 'Invalid quantity or food version' using errcode = '22023';
    end if;
    select * into v_entry from public.diary_entries where id = v_id and user_id = v_user;
    if found then
      if v_entry.food_id is distinct from v_food_id or v_entry.quantity <> v_quantity or v_entry.diary_date <> v_date then
        raise exception 'Retry conflicts with existing entry' using errcode = '40001';
      end if;
    else
      select * into v_food from public.foods where id = v_food_id and user_id = v_user and not archived;
      if not found then raise exception 'Food unavailable or not owned' using errcode = '42501'; end if;
      if v_food.version <> v_version then
        raise exception 'Food changed since preview' using errcode = '40001';
      end if;
      insert into public.diary_entries (id,user_id,food_id,quantity,diary_date)
      values (v_id,v_user,v_food_id,v_quantity,v_date) on conflict (id) do nothing;
      select * into v_entry from public.diary_entries where id=v_id and user_id=v_user;
      if not found or v_entry.food_id is distinct from v_food_id or v_entry.quantity <> v_quantity or v_entry.diary_date <> v_date then
        raise exception 'Entry ID conflict' using errcode = '40001';
      end if;
    end if;
    return next v_entry;
  end loop;
end;
$$;
revoke all on function public.add_library_entries(jsonb) from public, anon;
grant execute on function public.add_library_entries(jsonb) to authenticated;
commit;

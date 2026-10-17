begin;

-- One RPC request is one transaction. Existing UUIDs make retries idempotent.
create function public.add_library_entries(p_items jsonb)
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
      if v_entry.food_id <> v_food_id or v_entry.quantity <> v_quantity or v_entry.diary_date <> v_date then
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
      if not found or v_entry.food_id <> v_food_id or v_entry.quantity <> v_quantity or v_entry.diary_date <> v_date then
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

begin;
create function app_private.valid_food_servings(value jsonb) returns boolean
language plpgsql immutable security invoker set search_path = '' as $$
declare item jsonb; seen text[] := '{}';
begin
  if jsonb_typeof(value) <> 'array' or jsonb_array_length(value) > 50 then return false; end if;
  for item in select * from jsonb_array_elements(value) loop
    if jsonb_typeof(item) <> 'object' then return false; end if;
    if (select count(*) from jsonb_object_keys(item)) <> 3
      or not (item ?& array['id','label','quantity']) then return false; end if;
    if jsonb_typeof(item->'id') <> 'string' or (item->>'id') !~ '^[A-Za-z0-9_-]{1,64}$'
      or item->>'id' = any(seen) then return false; end if;
    seen := array_append(seen, item->>'id');
    if jsonb_typeof(item->'label') <> 'string' or length(btrim(item->>'label')) = 0
      or length(item->>'label') > 60 or jsonb_typeof(item->'quantity') <> 'number' then return false; end if;
    if (item->>'quantity')::numeric <= 0 or (item->>'quantity')::numeric > 100000 then return false; end if;
  end loop;
  return true;
exception when others then return false;
end;
$$;
revoke all on function app_private.valid_food_servings(jsonb) from public;
grant execute on function app_private.valid_food_servings(jsonb) to authenticated;
alter table public.foods add column servings jsonb not null default '[]'::jsonb
  constraint foods_valid_servings check(app_private.valid_food_servings(servings));
grant update(servings) on public.foods to authenticated;

create or replace function app_private.entry_snapshot() returns trigger
language plpgsql security invoker set search_path = '' as $$
declare f public.foods%rowtype;
begin
  if tg_op = 'INSERT' then
    select * into f from public.foods where id = new.food_id and user_id = new.user_id and not archived;
    if not found then raise exception 'Food unavailable or not owned by caller' using errcode = '42501'; end if;
    new.snapshot := jsonb_build_object(
      'id', f.id, 'name', f.name, 'basisQuantity', f.basis_quantity, 'basisUnit', f.basis_unit,
      'servingLabel', f.serving_label, 'servings', f.servings,
      'nutrition', jsonb_build_object('kcal',f.kcal,'protein',f.protein_g,'carbs',f.carbs_g,'fat',f.fat_g),
      'description', f.description, 'icon', f.icon, 'source', f.source_kind, 'archived', false);
  else
    if new.food_id is distinct from old.food_id then raise exception 'Changing diary food requires a new entry'; end if;
    new.snapshot := old.snapshot;
  end if;
  return new;
end;
$$;
revoke all on function app_private.entry_snapshot() from public, anon, authenticated;
commit;

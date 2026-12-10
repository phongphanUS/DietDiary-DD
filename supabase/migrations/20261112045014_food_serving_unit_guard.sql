begin;
create function app_private.food_serving_unit_guard() returns trigger
language plpgsql security invoker set search_path = '' as $$
begin
  if new.basis_unit is distinct from old.basis_unit and jsonb_array_length(new.servings)>0 then
    raise exception 'Clear personal servings before changing basis unit' using errcode='23514';
  end if;
  return new;
end;
$$;
revoke all on function app_private.food_serving_unit_guard() from public, anon, authenticated;
create trigger food_serving_unit_guard before update on public.foods
for each row execute function app_private.food_serving_unit_guard();
commit;

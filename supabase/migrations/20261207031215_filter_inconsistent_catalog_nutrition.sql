begin;

create function app_private.catalog_nutrition_consistent(
  p_nutrition jsonb, p_basis_quantity numeric, p_basis_unit text
) returns boolean
language sql immutable security invoker set search_path = '' as $$
  select case when app_private.complete_diary_nutrition(p_nutrition) is true then (
    select
      abs(kcal - (4 * protein + 4 * carbs + 9 * fat))
        <= greatest(kcal * 0.25, p_basis_quantity * case when p_basis_unit = 'serving' then 20 else 0.2 end)
      and (p_basis_unit <> 'g' or protein + carbs + fat <= p_basis_quantity * 1.02)
    from (
      select
        (p_nutrition->>'kcal')::numeric as kcal,
        (p_nutrition->>'protein')::numeric as protein,
        (p_nutrition->>'carbs')::numeric as carbs,
        (p_nutrition->>'fat')::numeric as fat
    ) as macros
  ) else false end;
$$;
revoke all on function app_private.catalog_nutrition_consistent(jsonb, numeric, text)
  from public, anon, authenticated;

-- Unpublish suspect rows and invalidate any previews opened before the filter.
update public.nutrition_catalog
set published = false, version = version + 1
where published and app_private.catalog_nutrition_consistent(nutrition, basis_quantity, basis_unit) is not true;

alter table public.nutrition_catalog add constraint nutrition_catalog_published_nutrition_consistent
  check (not published or app_private.catalog_nutrition_consistent(nutrition, basis_quantity, basis_unit) is true);

commit;

-- Generated from nutrition-catalog-seed.json.
begin;
do $$
declare rejected text;
begin
  select string_agg(coalesce(source_food_id, '?') || ': ' || detail, ', ')
    into rejected from app_private.import_nutrition_catalog(E'[
  {
    "source_food_id": "171077",
    "source_description": "Chicken, broiler or fryers, breast, skinless, boneless, meat only, raw",
    "name": "Ức gà sống",
    "variant": "Bỏ da, bỏ xương",
    "aliases": "thịt gà phi lê",
    "basis_quantity": 100,
    "basis_unit": "g",
    "nutrition": {
      "kcal": 120,
      "protein": 22.5,
      "carbs": 0,
      "fat": 2.62
    },
    "published": true
  },
  {
    "source_food_id": "171477",
    "source_description": "Chicken, broilers or fryers, breast, meat only, cooked, roasted",
    "name": "Ức gà chín",
    "variant": "Thịt ức bỏ da, nướng",
    "aliases": "thịt gà phi lê",
    "basis_quantity": 100,
    "basis_unit": "g",
    "nutrition": {
      "kcal": 165,
      "protein": 31.02,
      "carbs": 0,
      "fat": 3.57
    },
    "published": true
  },
  {
    "source_food_id": "168878",
    "source_description": "Rice, white, long-grain, regular, enriched, cooked",
    "name": "Cơm trắng",
    "variant": "Gạo hạt dài tăng cường vi chất, đã nấu",
    "aliases": "cơm chín gạo trắng",
    "basis_quantity": 100,
    "basis_unit": "g",
    "nutrition": {
      "kcal": 130,
      "protein": 2.69,
      "carbs": 28.17,
      "fat": 0.28
    },
    "published": true
  },
  {
    "source_food_id": "173424",
    "source_description": "Egg, whole, cooked, hard-boiled",
    "name": "Trứng gà luộc",
    "variant": "Luộc chín, cả lòng trắng và lòng đỏ",
    "aliases": "trứng nguyên quả",
    "basis_quantity": 100,
    "basis_unit": "g",
    "nutrition": {
      "kcal": 155,
      "protein": 12.58,
      "carbs": 1.12,
      "fat": 10.61
    },
    "published": true
  },
  {
    "source_food_id": "173944",
    "source_description": "Bananas, raw",
    "name": "Chuối",
    "variant": "Tươi, phần ăn được",
    "aliases": "quả chuối trái chuối",
    "basis_quantity": 100,
    "basis_unit": "g",
    "nutrition": {
      "kcal": 89,
      "protein": 1.09,
      "carbs": 22.84,
      "fat": 0.33
    },
    "published": true
  }
]'::jsonb) where result = 'rejected';
  if rejected is not null then raise exception 'Catalog seed rejected: %', rejected; end if;
end;
$$;
commit;

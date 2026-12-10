import { readFile } from 'node:fs/promises'

const args = process.argv.slice(2)
const path = args.find((arg) => arg !== '--strict-seed')
const curated = new URL('../src/data/nutrition-catalog-seed.json', import.meta.url)
const batch = JSON.parse(await readFile(path ?? curated, 'utf8'))
if (!Array.isArray(batch) || batch.length < 1 || batch.length > 1000) {
  throw new Error('Lô nhập phải có từ 1 đến 1.000 bản ghi.')
}
// An SQL literal with doubled quotes works with names and source descriptions.
const json = JSON.stringify(batch, null, 2).replaceAll('\\', '\\\\').replaceAll("'", "''")
const input = `E'${json}'::jsonb`
if (args.includes('--strict-seed')) {
  console.log(`-- Generated from nutrition-catalog-seed.json.
begin;
do $$
declare rejected text;
begin
  select string_agg(coalesce(source_food_id, '?') || ': ' || detail, ', ')
    into rejected from app_private.import_nutrition_catalog(${input}) where result = 'rejected';
  if rejected is not null then raise exception 'Catalog seed rejected: %', rejected; end if;
end;
$$;
commit;`)
} else {
  console.log(`select * from app_private.import_nutrition_catalog(${input});`)
}

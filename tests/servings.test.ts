import assert from 'node:assert/strict'
import test from 'node:test'
import { readFile } from 'node:fs/promises'
import { PGlite } from '@electric-sql/pglite'
import { validServings, servingQuantity } from '../src/domain/servings.ts'
import { makeEntry, scaleNutrition, dayTotal } from '../src/domain/nutrition.ts'
import type { Food } from '../src/domain/model.ts'

const food: Food = {
  id: 'oishi',
  name: 'Oishi',
  basisQuantity: 100,
  basisUnit: 'g',
  servingLabel: '',
  nutrition: { kcal: 513, protein: 5.2, carbs: 62.3, fat: 26.7 },
  description: '',
  icon: 'leaf',
  source: 'manual',
  archived: false,
  servings: [
    { id: 'small', label: 'Gói nhỏ', quantity: 30 },
    { id: 'medium', label: 'Gói vừa', quantity: 68 },
    { id: 'large', label: 'Gói lớn', quantity: 150 },
  ],
}
test('30/68/150 g servings and fractional counts scale source kcal independently without intermediate rounding', () => {
  for (const [id, count, grams] of [
    ['small', 0.5, 15],
    ['medium', 2, 136],
    ['large', 1, 150],
  ] as const) {
    const quantity = servingQuantity(food, id, count)
    assert.equal(quantity, grams)
    const n = scaleNutrition(food, quantity)
    assert.equal(n.kcal, 513 * (grams / 100))
    assert.equal(n.carbs, 62.3 * (grams / 100))
  }
  assert.throws(() => servingQuantity(food, 'missing', 1))
  assert.throws(() => servingQuantity(food, 'medium', Infinity))
  const entry = makeEntry(food, 136, '2026-11-12', 'entry')
  const before = dayTotal([entry], entry.date)
  const edited = structuredClone(food)
  edited.servings![1].quantity = 85
  edited.nutrition.kcal = 600
  assert.deepEqual(dayTotal([entry], entry.date), before)
  assert.equal(entry.snapshot.servings![1].quantity, 68)
})
test('serving input rejects duplicates, missing values, foreign fields and invalid quantities', () => {
  assert.equal(validServings(food.servings), true)
  for (const invalid of [
    null,
    {},
    [{ id: 'x', label: '', quantity: 30 }],
    [{ id: 'x', label: 'Gói', quantity: 0 }],
    [{ id: 'x', label: 'Gói', quantity: Infinity }],
    [{ id: 'x', label: 'Gói', quantity: '68' }],
    [{ id: 'x', label: 'Gói', quantity: 68, user_id: 'other' }],
    [food.servings![0], food.servings![0]],
  ])
    assert.equal(validServings(invalid), false)
})
test('servings SQL keeps ownership, atomic validation, legacy edits and immutable snapshots', async () => {
  const db = new PGlite()
  try {
    await db.exec(`create role anon; create role authenticated; create schema auth;
      create table auth.users(id uuid primary key); create table auth.identities(user_id uuid,provider text);
      create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
      grant usage on schema auth,public to anon,authenticated; grant execute on function auth.uid() to anon,authenticated;`)
    for (const name of ['202610130001_initial.sql', '20261012234446_allow_google_accounts.sql'])
      await db.exec(
        await readFile(new URL('../supabase/migrations/' + name, import.meta.url), 'utf8'),
      )
    await db.exec(
      await readFile(
        new URL('../supabase/migrations/20261112044118_food_servings.sql', import.meta.url),
        'utf8',
      ),
    )
    await db.exec(
      await readFile(
        new URL(
          '../supabase/migrations/20261112045014_food_serving_unit_guard.sql',
          import.meta.url,
        ),
        'utf8',
      ),
    )
    const owner = '11111111-1111-4111-8111-111111111111',
      other = '22222222-2222-4222-8222-222222222222'
    await db.exec(
      `insert into auth.users values('${owner}'),('${other}'); insert into auth.identities values('${owner}','google'),('${other}','google'); set role authenticated; select set_config('request.jwt.claim.sub','${owner}',false);`,
    )
    await db.query(
      `insert into public.foods(id,name,basis_quantity,basis_unit,kcal,protein_g,carbs_g,fat_g,servings) values('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','Oishi',100,'g',513,5.2,62.3,26.7,$1)`,
      [JSON.stringify(food.servings)],
    )
    await assert.rejects(
      db.query(`update public.foods set servings='[{"id":"x","label":"bad","quantity":0}]'`),
      /check constraint/,
    )
    await assert.rejects(
      db.query("update public.foods set basis_unit='ml'"),
      /Clear personal servings/,
    )
    await db.exec(
      `insert into public.diary_entries(id,food_id,diary_date,quantity) values('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb','aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','2026-11-12',136); update public.foods set servings='[]',kcal=600;`,
    )
    const snap = (await db.query<{ snapshot: Food }>('select snapshot from public.diary_entries'))
      .rows[0].snapshot
    assert.equal(snap.servings![1].quantity, 68)
    assert.equal(snap.nutrition.kcal, 513)
    await db.exec(`select set_config('request.jwt.claim.sub','${other}',false)`)
    assert.equal((await db.query('select * from public.foods')).rows.length, 0)
    assert.equal(
      (await db.query("update public.foods set servings='[]' returning id")).rows.length,
      0,
    )
  } finally {
    await db.close()
  }
})

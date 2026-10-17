import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'
import { PGlite } from '@electric-sql/pglite'

test('library batch RPC enforces atomicity, owner/source version and idempotency', async (t) => {
  const db = new PGlite()
  const owner = '11111111-1111-4111-8111-111111111111'
  const other = '22222222-2222-4222-8222-222222222222'
  const stranger = '33333333-3333-4333-8333-333333333333'
  const food = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'
  const otherFood = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'
  let counter = 1
  function item(foodId = food, extra = {}) {
    return {
      id: `cccccccc-cccc-4ccc-8ccc-${String(counter++).padStart(12, '0')}`,
      food_id: foodId,
      quantity: 150,
      diary_date: '2026-10-14',
      food_version: 1,
      ...extra,
    }
  }
  try {
    await db.exec(`create role anon; create role authenticated; create schema auth;
      create table auth.users(id uuid primary key); create table auth.identities(user_id uuid,provider text);
      create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid; $$;
      grant usage on schema auth,public to anon,authenticated;`)
    for (const filename of [
      '202610130001_initial.sql',
      '20261012234446_allow_google_accounts.sql',
      '20261013214423_add_library_entries.sql',
    ])
      await db.exec(
        await readFile(new URL(`../supabase/migrations/${filename}`, import.meta.url), 'utf8'),
      )
    for (const id of [owner, other, stranger])
      await db.query('insert into auth.users values ($1)', [id])
    for (const id of [owner, other])
      await db.query("insert into auth.identities values ($1,'google')", [id])
    async function asUser(id: string, sql: string, params: unknown[] = []) {
      await db.exec('begin; set local role authenticated;')
      try {
        await db.query("select set_config('request.jwt.claim.sub',$1,true)", [id])
        const result = await db.query(sql, params)
        await db.exec('commit;')
        return result.rows as Record<string, unknown>[]
      } catch (error) {
        await db.exec('rollback;')
        throw error
      }
    }
    const create = `insert into public.foods(id,user_id,name,basis_quantity,basis_unit,kcal,protein_g,carbs_g,fat_g) values($1,$2,'Món',100,'g',200,10,20,8)`
    await asUser(owner, create, [food, owner])
    await asUser(other, create, [otherFood, other])
    const rpc = (id: string, items: unknown) =>
      asUser(id, 'select * from public.add_library_entries($1::jsonb)', [JSON.stringify(items)])
    await t.test(
      'authenticated owner saves multiple independent snapshots; retry adds no duplicates',
      async () => {
        const items = [item(), item(food, { quantity: 70 })]
        const result = await rpc(owner, items)
        assert.equal(result.length, 2)
        assert.equal((result[0].snapshot as { nutrition: { kcal: number } }).nutrition.kcal, 200)
        await rpc(owner, items)
        assert.equal((await asUser(owner, 'select id from public.diary_entries')).length, 2)
      },
    )
    await t.test('one foreign food makes entire batch roll back', async () => {
      const before = await asUser(owner, 'select id from public.diary_entries')
      await assert.rejects(rpc(owner, [item(), item(otherFood)]), /Food unavailable/)
      assert.deepEqual(await asUser(owner, 'select id from public.diary_entries'), before)
    })
    await t.test('non-Google and anonymous cannot call RPC', async () => {
      await assert.rejects(rpc(stranger, [item()]), /Google account/)
      await db.exec('begin; set local role anon;')
      try {
        await assert.rejects(
          db.query("select * from public.add_library_entries('[]')"),
          /permission denied/,
        )
      } finally {
        await db.exec('rollback;')
      }
    })
    await t.test(
      'source edit since preview blocks batch; retry of acknowledged batch keeps old snapshots',
      async () => {
        const items = [item()]
        await rpc(owner, items)
        await asUser(owner, 'update public.foods set kcal=220 where id=$1', [food])
        await assert.rejects(rpc(owner, [item()]), /Food changed/)
        const retry = await rpc(owner, items)
        assert.equal((retry[0].snapshot as { nutrition: { kcal: number } }).nutrition.kcal, 200)
      },
    )
    await t.test('changed retry payload conflicts instead of creating or overwriting', async () => {
      const items = [item(food, { food_version: 2 })]
      await rpc(owner, items)
      await assert.rejects(rpc(owner, [{ ...items[0], quantity: 160 }]), /Retry conflicts/)
    })
    await t.test(
      'duplicate IDs, mixed dates, malformed and oversized payloads are rejected',
      async () => {
        const row = item(food, { food_version: 2 })
        for (const items of [
          [],
          [row, row],
          [row, item(food, { diary_date: '2026-10-13' })],
          {},
          Array.from({ length: 31 }, () => item()),
        ])
          await assert.rejects(rpc(owner, items))
        await assert.rejects(
          rpc(owner, [item(food, { quantity: 0, food_version: 2 })]),
          /Invalid quantity/,
        )
      },
    )
  } finally {
    await db.close()
  }
})

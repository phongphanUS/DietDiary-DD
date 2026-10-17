import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'
import { PGlite } from '@electric-sql/pglite'

// Real PostgreSQL engine in WASM. Auth users/JWT context are simulated here;
// OAuth, PostgREST and the hosted Supabase service still need integration QA.
const owner = '11111111-1111-4111-8111-111111111111'
const other = '22222222-2222-4222-8222-222222222222'
const stranger = '33333333-3333-4333-8333-333333333333'
const foodId = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'
const entryId = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'

test('schema Supabase: Google access, ownership, snapshots, constraints and conflict guards', async (t) => {
  const db = new PGlite()
  try {
    await db.exec(`
      create role anon;
      create role authenticated;
      create schema auth;
      create table auth.users (id uuid primary key, raw_user_meta_data jsonb default '{}');
      create table auth.identities (user_id uuid references auth.users(id), provider text);
      create function auth.uid() returns uuid language sql stable as $$
        select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid;
      $$;
      grant usage on schema auth, public to authenticated, anon;
      grant execute on function auth.uid() to authenticated, anon;
    `)
    const migration = await readFile(
      new URL('../supabase/migrations/202610130001_initial.sql', import.meta.url),
      'utf8',
    )
    await db.exec(migration)
    for (const id of [owner, other, stranger]) {
      await db.query('insert into auth.users(id) values ($1)', [id])
    }
    for (const id of [owner, other]) {
      await db.query("insert into auth.identities(user_id, provider) values ($1, 'google')", [id])
    }
    // A legacy membership must not grant a non-Google account access.
    await db.query('insert into app_private.members(user_id) values ($1)', [stranger])
    await db.query(
      'update auth.users set raw_user_meta_data = \'{"provider":"google"}\' where id = $1',
      [stranger],
    )
    await db.exec(
      await readFile(
        new URL('../supabase/migrations/20261012234446_allow_google_accounts.sql', import.meta.url),
        'utf8',
      ),
    )

    async function asUser<T>(id: string, sql: string, params: unknown[] = []) {
      await db.exec('begin; set local role authenticated;')
      try {
        await db.query("select set_config('request.jwt.claim.sub', $1, true)", [id])
        const result = await db.query<T>(sql, params)
        await db.exec('commit;')
        return result.rows
      } catch (e) {
        await db.exec('rollback;')
        throw e
      }
    }

    await t.test('initial tables are empty and anonymous clients cannot read', async () => {
      assert.deepEqual(await asUser(owner, 'select * from public.foods'), [])
      await db.exec('begin; set local role anon;')
      try {
        await assert.rejects(db.query('select * from public.foods'), /permission denied/)
      } finally {
        await db.exec('rollback;')
      }
    })

    await t.test('Google account has access without membership or approval', async () => {
      assert.equal(
        (
          await asUser<{ allowed: boolean }>(other, 'select public.can_use_dietdiary() as allowed')
        )[0].allowed,
        true,
      )
      await asUser(other, 'insert into public.profiles(user_id) values ($1)', [other])
      assert.equal((await asUser(other, 'select * from public.profiles')).length, 1)
      assert.deepEqual(await asUser(owner, 'select * from public.profiles'), [])
      assert.deepEqual(
        await asUser(
          owner,
          "update public.profiles set timezone = 'UTC' where user_id = $1 returning user_id",
          [other],
        ),
        [],
      )
    })

    await t.test(
      'non-Google account cannot use legacy membership or forged metadata for access',
      async () => {
        const result = await asUser<{ allowed: boolean }>(
          stranger,
          'select public.can_use_dietdiary() as allowed',
        )
        assert.equal(result[0].allowed, false)
        await assert.rejects(
          asUser(stranger, 'insert into public.profiles(user_id) values ($1)', [stranger]),
          /row-level security/,
        )
        await assert.rejects(
          asUser(stranger, 'insert into app_private.members(user_id) values ($1)', [stranger]),
          /permission denied/,
        )
        await assert.rejects(
          asUser(stranger, 'select * from app_private.members'),
          /permission denied/,
        )
      },
    )

    await t.test(
      'owner can create food; foreign ownership and invalid nutrients fail',
      async () => {
        const sql = `insert into public.foods(id, name, basis_quantity, basis_unit,
        kcal, protein_g, carbs_g, fat_g) values ($1,'Món kiểm chứng',100,'g',200,10,20,8)
        returning user_id, version`
        const rows = await asUser<{ user_id: string; version: number }>(owner, sql, [foodId])
        assert.equal(rows[0].user_id, owner)
        assert.equal(rows[0].version, 1)
        await assert.rejects(
          asUser(
            other,
            `insert into public.foods(user_id, name,
        basis_quantity, basis_unit, kcal, protein_g, carbs_g, fat_g)
        values ($1,'Giả mạo',100,'g',200,10,20,8)`,
            [owner],
          ),
          /row-level security/,
        )
        await assert.rejects(
          asUser(owner, 'update public.foods set protein_g = -1 where id = $1', [foodId]),
          /check constraint/,
        )
        await assert.rejects(
          asUser(owner, "update public.foods set kcal = 'NaN'::numeric where id = $1", [foodId]),
          /check constraint/,
        )
      },
    )

    await t.test('another Google user cannot read, edit, delete or link owner food', async () => {
      assert.deepEqual(await asUser(other, 'select * from public.foods'), [])
      assert.deepEqual(
        await asUser(other, "update public.foods set name = 'Sai' where id = $1 returning id", [
          foodId,
        ]),
        [],
      )
      await assert.rejects(
        asUser(
          other,
          `insert into public.diary_entries(food_id, diary_date, quantity)
          values ($1,'2026-10-13',150)`,
          [foodId],
        ),
        /unavailable/,
      )
      await assert.rejects(
        asUser(owner, 'delete from public.foods where id = $1', [foodId]),
        /permission denied/,
      )
    })

    await t.test(
      'diary snapshot is generated at server; duplicate ID cannot double-add',
      async () => {
        const rows = await asUser<{ snapshot: { nutrition: { kcal: number } } }>(
          owner,
          `insert into public.diary_entries(id, food_id, diary_date, quantity, snapshot)
        values ($1,$2,'2026-10-13',150,'{"forged": true}') returning snapshot`,
          [entryId, foodId],
        )
        assert.equal(rows[0].snapshot.nutrition.kcal, 200)
        await assert.rejects(
          asUser(
            owner,
            `insert into public.diary_entries(id, food_id, diary_date, quantity)
         values ($1,$2,'2026-10-13',150)`,
            [entryId, foodId],
          ),
          /duplicate key/,
        )
        assert.deepEqual(await asUser(other, 'select * from public.diary_entries'), [])
        assert.deepEqual(
          await asUser(other, 'delete from public.diary_entries where id = $1 returning id', [
            entryId,
          ]),
          [],
        )
      },
    )

    await t.test(
      'library edit leaves diary history unchanged; snapshot cannot be rewritten',
      async () => {
        await asUser(owner, 'update public.foods set kcal = 220 where id = $1', [foodId])
        const rows = await asUser<{ snapshot: { nutrition: { kcal: number } } }>(
          owner,
          'select snapshot from public.diary_entries where id = $1',
          [entryId],
        )
        assert.equal(rows[0].snapshot.nutrition.kcal * 1.5, 300)
        await assert.rejects(
          asUser(owner, `update public.diary_entries set snapshot = '{}' where id = $1`, [entryId]),
          /permission denied/,
        )
        await asUser(owner, 'update public.diary_entries set quantity = 120 where id = $1', [
          entryId,
        ])
      },
    )

    await t.test(
      'version condition rejects stale edits; server owns version metadata',
      async () => {
        // Library row is version 2 after the successful kcal edit above.
        const stale = await asUser(
          owner,
          'update public.foods set kcal = 240 where id = $1 and version = 1 returning id',
          [foodId],
        )
        assert.deepEqual(stale, [])
        const next = await asUser<{ version: number }>(
          owner,
          'update public.foods set kcal = 240 where id = $1 and version = 2 returning version',
          [foodId],
        )
        assert.equal(next[0].version, 3)
        await assert.rejects(
          asUser(owner, 'update public.foods set version = 1 where id = $1', [foodId]),
          /permission denied/,
        )
      },
    )

    await t.test(
      'derived target uses 4/4/9; explicit kcal preserved and date is unique',
      async () => {
        const insert = `insert into public.nutrition_targets(effective_from, kcal,
        protein_g, carbs_g, fat_g, kcal_mode) values ($1,$2,100,200,60,$3) returning kcal`
        const derived = await asUser<{ kcal: string }>(owner, insert, ['2026-10-13', 1, 'derived'])
        assert.equal(Number(derived[0].kcal), 1740)
        const explicit = await asUser<{ kcal: string }>(owner, insert, [
          '2026-10-14',
          1800,
          'explicit',
        ])
        assert.equal(Number(explicit[0].kcal), 1800)
        await assert.rejects(
          asUser(owner, insert, ['2026-10-13', 1800, 'explicit']),
          /duplicate key/,
        )
        assert.deepEqual(await asUser(other, 'select * from public.nutrition_targets'), [])
      },
    )

    await t.test('archiving food preserves entry and blocks new entries', async () => {
      await asUser(owner, 'update public.foods set archived = true where id = $1', [foodId])
      await assert.rejects(
        asUser(
          owner,
          `insert into public.diary_entries(food_id, diary_date, quantity)
        values ($1,'2026-10-14',100)`,
          [foodId],
        ),
        /unavailable/,
      )
      assert.equal((await asUser(owner, 'select id from public.diary_entries')).length, 1)
    })
  } finally {
    await db.close()
  }
})

import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'
import { PGlite } from '@electric-sql/pglite'

test('private food images: database ownership, immutable storage and safe replacement', async (t) => {
  const db = new PGlite()
  const owner = '11111111-1111-4111-8111-111111111111'
  const other = '22222222-2222-4222-8222-222222222222'
  const stranger = '33333333-3333-4333-8333-333333333333'
  const food = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'
  const photo = `${owner}/${food}/bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb.jpg`
  const foreignPhoto = `${other}/${food}/bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb.jpg`
  try {
    await db.exec(`
      create role anon; create role authenticated;
      create schema auth;
      create table auth.users(id uuid primary key);
      create table auth.identities(user_id uuid references auth.users(id), provider text);
      create function auth.uid() returns uuid language sql stable as $$
        select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid;
      $$;
      grant usage on schema auth, public to anon, authenticated;
      create schema storage;
      create table storage.buckets(id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
      create table storage.objects(id uuid primary key default gen_random_uuid(), bucket_id text references storage.buckets(id), name text not null, unique(bucket_id,name));
      alter table storage.objects enable row level security;
      grant usage on schema storage to anon, authenticated;
      grant select, insert, update, delete on storage.objects to authenticated;
    `)
    for (const name of [
      '202610130001_initial.sql',
      '20261012234446_allow_google_accounts.sql',
      '20261013205110_food_images.sql',
    ])
      await db.exec(
        await readFile(new URL(`../supabase/migrations/${name}`, import.meta.url), 'utf8'),
      )
    for (const id of [owner, other, stranger])
      await db.query('insert into auth.users(id) values ($1)', [id])
    for (const id of [owner, other])
      await db.query("insert into auth.identities values ($1, 'google')", [id])
    async function asUser(id: string, sql: string, params: unknown[] = []) {
      await db.exec('begin; set local role authenticated;')
      try {
        await db.query("select set_config('request.jwt.claim.sub', $1, true)", [id])
        const result = await db.query(sql, params)
        await db.exec('commit;')
        return result.rows
      } catch (error) {
        await db.exec('rollback;')
        throw error
      }
    }
    const createFood = `insert into public.foods(id,user_id,name,basis_quantity,basis_unit,kcal,protein_g,carbs_g,fat_g,photo_path)
      values ($1,$2,'Món',100,'g',200,10,20,8,$3) returning id`
    await t.test('private bucket only accepts JPEG up to 512 KB', async () => {
      const result = await db.query(
        'select public,file_size_limit,allowed_mime_types from storage.buckets',
      )
      assert.deepEqual(result.rows, [
        { public: false, file_size_limit: 524288, allowed_mime_types: ['image/jpeg'] },
      ])
    })
    await t.test('anonymous cannot read or upload; non-Google cannot upload', async () => {
      await db.exec('begin; set local role anon;')
      try {
        await assert.rejects(db.query('select * from storage.objects'), /permission denied/)
      } finally {
        await db.exec('rollback;')
      }
      await assert.rejects(
        asUser(stranger, "insert into storage.objects(bucket_id,name) values ('food-images',$1)", [
          photo.replace(owner, stranger),
        ]),
        /row-level security/,
      )
    })
    await t.test(
      'owner uploads; another account cannot read, delete or forge owner path',
      async () => {
        await asUser(
          owner,
          "insert into storage.objects(bucket_id,name) values ('food-images',$1)",
          [photo],
        )
        assert.equal((await asUser(owner, 'select name from storage.objects')).length, 1)
        assert.deepEqual(await asUser(other, 'select name from storage.objects'), [])
        assert.deepEqual(
          await asUser(other, 'delete from storage.objects where name=$1 returning name', [photo]),
          [],
        )
        await assert.rejects(
          asUser(other, "insert into storage.objects(bucket_id,name) values ('food-images',$1)", [
            photo,
          ]),
          /row-level security/,
        )
        await assert.rejects(
          asUser(owner, "insert into storage.objects(bucket_id,name) values ('food-images',$1)", [
            `${owner}/../evil.jpg`,
          ]),
          /row-level security/,
        )
      },
    )
    await t.test('database rejects foreign, wrong-food and missing photo references', async () => {
      await assert.rejects(asUser(owner, createFood, [food, owner, foreignPhoto]))
      await assert.rejects(
        asUser(owner, createFood, [
          food,
          owner,
          photo.replace(food, 'cccccccc-cccc-4ccc-8ccc-cccccccccccc'),
        ]),
      )
      await assert.rejects(
        asUser(owner, createFood, [
          food,
          owner,
          photo.replace(
            'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
            'cccccccc-cccc-4ccc-8ccc-cccccccccccc',
          ),
        ]),
      )
      await asUser(owner, createFood, [food, owner, photo])
    })
    await t.test('attached image cannot be deleted or overwritten', async () => {
      assert.deepEqual(
        await asUser(owner, 'delete from storage.objects where name=$1 returning name', [photo]),
        [],
      )
      assert.deepEqual(
        await asUser(
          owner,
          "update storage.objects set name='changed.jpg' where name=$1 returning name",
          [photo],
        ),
        [],
      )
    })
    await t.test(
      'unlink preserves nutrition and diary snapshot, then permits cleanup',
      async () => {
        await asUser(
          owner,
          'insert into public.diary_entries(user_id,food_id,diary_date,quantity) values ($1,$2,$3,150)',
          [owner, food, '2026-10-14'],
        )
        const before = await asUser(owner, 'select snapshot from public.diary_entries')
        await asUser(owner, 'update public.foods set photo_path=null where id=$1 and version=1', [
          food,
        ])
        assert.deepEqual(await asUser(owner, 'select snapshot from public.diary_entries'), before)
        assert.deepEqual(
          await asUser(owner, 'select kcal,protein_g,carbs_g,fat_g,version from public.foods'),
          [{ kcal: '200', protein_g: '10', carbs_g: '20', fat_g: '8', version: 2 }],
        )
        assert.equal(
          (await asUser(owner, 'delete from storage.objects where name=$1 returning name', [photo]))
            .length,
          1,
        )
      },
    )
  } finally {
    await db.close()
  }
})

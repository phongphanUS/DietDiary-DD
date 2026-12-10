import { readFile } from 'node:fs/promises'
import { PGlite } from '@electric-sql/pglite'

export const owner = '11111111-1111-4111-8111-111111111111'
export const other = '22222222-2222-4222-8222-222222222222'
export const stranger = '33333333-3333-4333-8333-333333333333'

export async function diaryDatabase(...migrations: string[]) {
  const db = new PGlite()
  try {
    await db.exec(`create role anon; create role authenticated; create schema auth;
      create table auth.users(id uuid primary key); create table auth.identities(user_id uuid,provider text);
      create schema storage;
      create table storage.buckets(id text primary key, name text, public boolean, file_size_limit int, allowed_mime_types text[]);
      create table storage.objects(bucket_id text, name text);
      create function auth.uid() returns uuid language sql stable as $$
        select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid;
      $$;
      grant usage on schema auth,public to anon,authenticated;`)
    for (const file of [
      '202610130001_initial.sql',
      '20261012234446_allow_google_accounts.sql',
      '20261013205110_food_images.sql',
      '20261013214423_add_library_entries.sql',
      '20261112044118_food_servings.sql',
      '20261112045014_food_serving_unit_guard.sql',
      '20261206080000_direct_diary_entries.sql',
      ...migrations,
    ])
      await db.exec(
        await readFile(new URL(`../../supabase/migrations/${file}`, import.meta.url), 'utf8'),
      )
    for (const id of [owner, other, stranger])
      await db.query('insert into auth.users values ($1)', [id])
    for (const id of [owner, other])
      await db.query("insert into auth.identities values ($1,'google')", [id])

    async function asUser(id: string | null, sql: string, params: unknown[] = []) {
      await db.exec(id ? 'begin; set local role authenticated;' : 'begin; set local role anon;')
      try {
        if (id) await db.query("select set_config('request.jwt.claim.sub',$1,true)", [id])
        const { rows } = await db.query(sql, params)
        await db.exec('commit;')
        return rows as Record<string, unknown>[]
      } catch (error) {
        await db.exec('rollback;')
        throw error
      }
    }
    return { db, asUser }
  } catch (error) {
    await db.close()
    throw error
  }
}

import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'
import { PGlite } from '@electric-sql/pglite'
const owner = '11111111-1111-4111-8111-111111111111',
  other = '22222222-2222-4222-8222-222222222222'
const requestId = (n: number) => `aaaaaaaa-aaaa-4aaa-8aaa-${String(n).padStart(12, '0')}`

test('label quota database: ownership, cross-account limits, failed calls, duplicates and actual accounting', async (t) => {
  const db = new PGlite()
  try {
    await db.exec(`create role anon; create role authenticated; create role service_role; create schema auth;
      create table auth.users(id uuid primary key);
      create table auth.identities(user_id uuid references auth.users(id),provider text);
      insert into auth.users values('${owner}'),('${other}');
      insert into auth.identities values('${owner}','google');`)
    await db.exec(
      await readFile(
        new URL('../supabase/migrations/20261027023145_nutrition_label_ocr.sql', import.meta.url),
        'utf8',
      ),
    )
    const reserve = async (id: number, user = owner, amount = 200) =>
      (
        await db.query<{ result: { status: string } }>(
          'select public.reserve_label_scan($1,$2,$3) as result',
          [user, requestId(id), amount],
        )
      ).rows[0].result.status
    await t.test(
      'anonymous and authenticated clients cannot read counters or call privileged RPCs',
      async () => {
        for (const role of ['anon', 'authenticated']) {
          await db.exec(`set role ${role}`)
          await assert.rejects(
            db.query('select public.reserve_label_scan($1,$2,200)', [owner, requestId(1)]),
            /permission denied/,
          )
          await assert.rejects(
            db.query('select * from app_private.label_scan_requests'),
            /permission denied/,
          )
          await db.exec('reset role')
        }
      },
    )
    await t.test(
      'service wrapper checks real identity, valid reservation and duplicate IDs',
      async () => {
        await db.exec('set role service_role')
        assert.equal(await reserve(1, other), 'forbidden')
        assert.equal(await reserve(1, owner, 301), 'invalid')
        assert.equal(await reserve(1), 'reserved')
        assert.equal(await reserve(1), 'duplicate')
        await db.exec('reset role')
      },
    )
    await t.test(
      'wrong user cannot settle another request; errors still consume quota',
      async () => {
        await db.query("select public.finish_label_scan($1,$2,'success',100,100,10)", [
          other,
          requestId(1),
        ])
        assert.equal(
          (await db.query<{ status: string }>('select status from app_private.label_scan_requests'))
            .rows[0].status,
          'reserved',
        )
        await db.query("select public.finish_label_scan($1,$2,'provider_error',null,null,null)", [
          owner,
          requestId(1),
        ])
        const row = (
          await db.query<{ charged_vnd: string }>(
            'select charged_vnd from app_private.label_scan_requests',
          )
        ).rows[0]
        assert.equal(Number(row.charged_vnd), 200)
        for (let i = 2; i <= 20; i++) assert.equal(await reserve(i), 'reserved')
        await db.query("insert into auth.identities values($1,'google')", [other])
        assert.equal(await reserve(21, other), 'day_limit', 'daily cap is global across accounts')
      },
    )
    await t.test(
      'monthly cap is 600 calls, with date boundaries at midnight Vietnam time',
      async () => {
        const monthStart = (
          await db.query<{ start: string }>(
            "select (date_trunc('month',clock_timestamp() at time zone 'Asia/Ho_Chi_Minh') at time zone 'Asia/Ho_Chi_Minh')::text as start",
          )
        ).rows[0].start
        for (let i = 21; i <= 600; i++)
          await db.query(
            'insert into app_private.label_scan_requests(request_id,user_id,created_at,reserved_vnd) values($1,$2,$3,100)',
            [requestId(i), owner, monthStart],
          )
        assert.equal(await reserve(601), 'month_limit')
        assert.equal(
          Number(
            (
              await db.query<{ count: string }>(
                'select count(*) as count from app_private.label_scan_requests',
              )
            ).rows[0].count,
          ),
          600,
        )
      },
    )
    await t.test(
      'actual usage settles its actual cost; unexpected overrun disables further paid requests',
      async () => {
        await db.query("select public.finish_label_scan($1,$2,'success',3000,200,27.3)", [
          owner,
          requestId(2),
        ])
        assert.equal(
          Number(
            (
              await db.query<{ charged_vnd: string }>(
                'select charged_vnd from app_private.label_scan_requests where request_id=$1',
                [requestId(2)],
              )
            ).rows[0].charged_vnd,
          ),
          27.3,
        )
        await db.query("select public.finish_label_scan($1,$2,'usage_exceeded',80000,4000,600)", [
          owner,
          requestId(3),
        ])
        assert.equal(await reserve(602), 'disabled')
      },
    )
  } finally {
    await db.close()
  }
})

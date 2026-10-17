// Conversation orchestration test: real application code and local PostgreSQL.
// Gemini replies and HTTP transport are scripted; this is not a language eval.
import assert from 'node:assert/strict'
import test from 'node:test'
import { readFile } from 'node:fs/promises'
import { PGlite } from '@electric-sql/pglite'
import type { SupabaseClient } from '@supabase/supabase-js'
import { createFoodDraftHandler } from '../supabase/functions/_shared/food-draft-handler.ts'
import { createFoodDraftApi } from '../src/data/supabase/food-draft.ts'
import {
  parseFoodDraft,
  draftTotals,
  type FoodDraft,
  type DraftRequest,
} from '../supabase/functions/_shared/food-draft.ts'
import { editDraftItem, libraryEntriesFromDraft } from '../src/domain/natural-draft.ts'
import { openRepository, ConflictError } from '../src/data/supabase/repository.ts'
import { createOnlineStore } from '../src/data/supabase/online-store.ts'
import { dayTotal } from '../src/domain/nutrition.ts'

const id = (n: number) => '70000000-0000-4000-8000-' + String(n).padStart(12, '0')
const owner = id(1),
  oishi = id(2),
  chicken = id(3),
  bao = id(4)
function initialItem(name: string, quantity: number, unit: 'g' | 'serving' = 'g') {
  return {
    id: null,
    name,
    quantity,
    unit,
    portionLabel: '',
    preparation: '',
    preparationOrigin: 'unknown',
    quantityOrigin: 'specified',
    basisQuantity: 100,
    basisUnit: unit,
    nutrition: { kcal: 999, protein: 10, carbs: 10, fat: 10 },
    assumptions: [],
    source: 'ai-estimate',
    foodId: null,
    foodVersion: null,
  }
}
test('multi-turn API -> form -> source choice -> repository/store -> SQL -> lost-response retry', async (t) => {
  const db = new PGlite()
  try {
    await db.exec(
      'create role anon; create role authenticated; create schema auth; create table auth.users(id uuid primary key); create table auth.identities(user_id uuid,provider text);',
    )
    await db.exec(
      "create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid; $$; grant usage on schema auth,public to anon,authenticated;",
    )
    for (const file of [
      '202610130001_initial.sql',
      '20261012234446_allow_google_accounts.sql',
      '20261013214423_add_library_entries.sql',
    ])
      await db.exec(
        await readFile(new URL('../supabase/migrations/' + file, import.meta.url), 'utf8'),
      )
    await db.query('insert into auth.users values ($1)', [owner])
    await db.query("insert into auth.identities values ($1,'google')", [owner])
    for (const [foodId, name, basis, unit, kcal, protein, carbs, fat] of [
      [oishi, 'Oishi Bí đỏ màu cam', 30, 'g', 147, 2, 19, 7],
      [chicken, 'Phi lê đùi tỏi không da sống', 100, 'g', 112, 19, 0, 4],
      [bao, 'Bánh bao thịt heo trứng muối', 1, 'serving', 300, 11, 37, 12],
    ])
      await db.query(
        'insert into public.foods(id,user_id,name,basis_quantity,basis_unit,kcal,protein_g,carbs_g,fat_g,serving_label) values($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)',
        [
          foodId,
          owner,
          name,
          basis,
          unit,
          kcal,
          protein,
          carbs,
          fat,
          unit === 'serving' ? 'cái' : '',
        ],
      )
    async function sql(query: string, values: unknown[] = []) {
      return db.transaction(async (tx) => {
        await tx.exec('set local role authenticated;')
        await tx.query("select set_config('request.jwt.claim.sub',$1,true)", [owner])
        const result = await tx.query(query, values)
        // Simulate PostgREST JSON serialization of numeric/timestamp columns.
        const rows = JSON.parse(JSON.stringify(result.rows)) as Record<string, unknown>[]
        for (const row of rows)
          for (const key of ['diary_date', 'effective_from'])
            if (typeof row[key] === 'string') row[key] = row[key].slice(0, 10)
        return rows
      })
    }
    let clock = Date.parse('2026-10-15T12:00:00Z'),
      rowCounter = 20,
      requestCounter = 100
    let providerOutput: unknown
    const providerInputs: Record<string, unknown>[] = []
    const backend = createFoodDraftHandler({
      env: (key) =>
        ({
          SUPABASE_URL: 'https://fixture.supabase.co',
          SUPABASE_ANON_KEY: 'fixture-public',
          GEMINI_API_KEY: 'fixture-key',
        })[key],
      now: () => clock,
      makeId: () => id(rowCounter++),
      log: () => {},
      fetch: async (input, init) => {
        const url = String(input)
        if (url.endsWith('/auth/v1/user')) return Response.json({ id: owner })
        if (url.includes('can_use_dietdiary')) return Response.json(true)
        if (url.includes('/rest/v1/foods'))
          return Response.json(await sql('select * from public.foods where not archived'))
        if (url.includes('googleapis')) {
          providerInputs.push(JSON.parse(JSON.parse(String(init?.body)).input))
          return Response.json({
            status: 'completed',
            steps: [
              {
                type: 'model_output',
                content: [{ type: 'text', text: JSON.stringify(providerOutput) }],
              },
            ],
          })
        }
        throw new Error('Unexpected HTTP request')
      },
    })
    let lastRequest: DraftRequest | null = null
    const apiClient = {
      functions: {
        invoke: async (_name: string, options: { body: DraftRequest }) => {
          clock += 6000
          lastRequest = structuredClone(options.body)
          const response = await backend(
            new Request('https://fixture.supabase.co/functions/v1/food-draft', {
              method: 'POST',
              headers: {
                Authorization: 'Bearer fixture',
                'Content-Type': 'application/json',
                Origin: 'http://127.0.0.1:5173',
              },
              body: JSON.stringify(options.body),
            }),
          )
          return response.ok
            ? { data: await response.json(), error: null }
            : { data: null, error: { context: response } }
        },
      },
    } as unknown as SupabaseClient
    const analyze = createFoodDraftApi(apiClient)
    let current: FoodDraft | null = null
    async function call(text: string, output: unknown) {
      providerOutput = output
      const result = await analyze({
        requestId: id(requestCounter++),
        text,
        date: current?.date ?? '2026-10-15',
        today: '2026-10-15',
        previous: current,
        action: 'analyze',
      })
      current = parseFoodDraft(result)
      return current
    }
    async function choose(itemId: string, foodId: string) {
      current = parseFoodDraft(
        await analyze({
          requestId: id(requestCounter++),
          text: 'Chọn nguồn',
          date: current!.date,
          today: '2026-10-15',
          previous: current,
          action: 'resolve',
          selections: [{ itemId, foodId }],
        }),
      )
    }
    let oishiRow = '',
      chickenRow = '',
      baoRow = ''
    await t.test(
      'initial sentence keeps 68g/150g; near name asks choice; exact chicken uses source',
      async () => {
        const result = await call('68g Oishi bí đao và 150g đùi tỏi gà phi lê không da', {
          intent: 'append',
          date: '2026-10-15',
          message: '',
          questions: [],
          items: [initialItem('Oishi bí đao', 68), initialItem('đùi tỏi gà phi lê không da', 150)],
        })
        oishiRow = result.items[0].id
        chickenRow = result.items[1].id
        assert.equal(result.items[0].resolution?.status, 'choice')
        assert.equal(result.items[1].foodId, chicken)
        assert.equal(draftTotals(result).total.kcal, 168)
        assert.equal(draftTotals(result).missing, 1)
      },
    )
    await t.test('choosing Oishi uses source basis and does not call Gemini', async () => {
      const before = providerInputs.length
      await choose(oishiRow, oishi)
      assert.equal(providerInputs.length, before)
      assert.equal(current!.items[0].quantity, 68)
      assert.equal(draftTotals(current!).total.kcal, 501.2)
    })
    await t.test('form edit 150 -> 125g is retained in input of next AI request', async () => {
      current = editDraftItem(current!, chickenRow, { quantity: 125 })
      assert.equal(current.items.find((i) => i.id === chickenRow)!.quantity, 125)
      await call('Gà còn 100g, thêm nửa bánh bao', {
        ...current,
        intent: 'append',
        items: current.items
          .map((i) => (i.id === chickenRow ? { ...i, quantity: 100 } : i))
          .concat(
            initialItem(
              'Bánh bao trứng muối',
              0.5,
              'serving',
            ) as unknown as (typeof current.items)[number],
          ),
      })
      const sent = lastRequest as unknown as DraftRequest
      assert.equal(sent.previous!.items.find((i) => i.id === chickenRow)!.quantity, 125)
      const providerPrevious = providerInputs.at(-1)!.previous as {
        items: { id: string; quantity: number; nutrition?: unknown }[]
      }
      assert.equal(providerPrevious.items.find((i) => i.id === chickenRow)!.quantity, 125)
      assert.equal(providerPrevious.items.find((i) => i.id === chickenRow)!.nutrition, undefined)
      assert.equal(current!.items.find((i) => i.id === chickenRow)!.quantity, 100)
      assert.equal(current!.items.find((i) => i.id === oishiRow)!.quantity, 68)
      baoRow = current!.items.find((i) => i.id !== oishiRow && i.id !== chickenRow)!.id
      assert.equal(current!.items.find((i) => i.id === baoRow)!.resolution?.status, 'choice')
    })
    await t.test('choose half bao and compute exact total 595.2', async () => {
      const before = providerInputs.length
      await choose(baoRow, bao)
      assert.equal(providerInputs.length, before)
      assert.equal(draftTotals(current!).total.kcal, 595.2)
    })
    await t.test('remove Oishi only, preserving chicken and bao IDs', async () => {
      await call('Bỏ Oishi', {
        ...current,
        intent: 'update',
        items: current!.items.filter((i) => i.id !== oishiRow),
      })
      assert.deepEqual(
        current!.items.map((i) => i.id),
        [chickenRow, baoRow],
      )
      assert.equal(draftTotals(current!).total.kcal, 262)
    })
    await t.test('a correct clarify reply keeps all numbers, IDs and date unchanged', async () => {
      const before = structuredClone(current!)
      await call('Sao nhiều calo vậy?', {
        ...current,
        intent: 'clarify',
        message: 'Gà và bánh bao được tính theo nguồn bạn chọn.',
      })
      assert.deepEqual(current!.items, before.items)
      assert.equal(current!.date, before.date)
    })
    await t.test('change date to yesterday without changing row quantities/source', async () => {
      const before = structuredClone(current!.items)
      await call('Chuyển sang hôm qua', { ...current, intent: 'update', date: '2026-10-14' })
      assert.deepEqual(current!.items, before)
      assert.equal(current!.date, '2026-10-14')
    })

    let loseResponse = true,
      rpcCalls = 0
    const repoClient = {
      auth: { getUser: async () => ({ data: { user: { id: owner } }, error: null }) },
      rpc: async (name: string, payload?: { p_items: unknown }) => {
        if (name === 'can_use_dietdiary') return { data: true, error: null }
        assert.equal(name, 'add_library_entries')
        rpcCalls++
        try {
          const rows = await sql('select * from public.add_library_entries($1::jsonb)', [
            JSON.stringify(payload!.p_items),
          ])
          if (loseResponse) {
            loseResponse = false
            return {
              data: null,
              error: { code: 'network', message: 'Response lost after SQL commit' },
            }
          }
          return { data: rows, error: null }
        } catch (error) {
          return {
            data: null,
            error: { code: (error as { code?: string }).code, message: String(error) },
          }
        }
      },
      from: (table: string) => {
        assert.ok(['foods', 'diary_entries', 'nutrition_targets'].includes(table))
        const query = {
          select: () => query,
          eq: () => query,
          order: () => query,
          range: async (start: number, end: number) => ({
            data: await sql('select * from public.' + table + ' order by id offset $1 limit $2', [
              start,
              end - start + 1,
            ]),
            error: null,
          }),
        }
        return query
      },
    } as unknown as SupabaseClient
    const repository = await openRepository(repoClient)
    const store = createOnlineStore(repository, await repository.load())
    const payload = libraryEntriesFromDraft(current!, new Set())
    await t.test(
      'SQL succeeds but lost HTTP response does not acknowledge false success in store',
      async () => {
        await assert.rejects(store.addEntries(payload), /Chưa xác nhận lưu/)
        assert.equal(store.state().entries.length, 0)
        assert.equal((await sql('select id from public.diary_entries')).length, 2)
        assert.deepEqual(
          payload.map((i) => i.id),
          [chickenRow, baoRow],
        )
      },
    )
    await t.test(
      'retry same draft recovers committed rows without duplication or wrong date',
      async () => {
        const saved = await store.addEntries(payload)
        assert.equal(saved.entries.length, 2)
        assert.equal((await sql('select id from public.diary_entries')).length, 2)
        assert.equal(dayTotal(saved.entries, '2026-10-14').kcal, 262)
        assert.equal(dayTotal(saved.entries, '2026-10-15').kcal, 0)
        assert.equal(rpcCalls, 2)
        assert.deepEqual(
          saved.entries.map((i) => i.id),
          [chickenRow, baoRow],
        )
      },
    )
    await t.test(
      'repeat confirmation remains idempotent and snapshots stay canonical',
      async () => {
        const saved = await store.addEntries(payload)
        assert.equal(saved.entries.length, 2)
        assert.equal(
          saved.entries.find((i) => i.snapshot.id === chicken)!.snapshot.nutrition.kcal,
          112,
        )
        assert.equal(saved.entries.find((i) => i.snapshot.id === bao)!.snapshot.nutrition.kcal, 300)
      },
    )
    await t.test(
      'source changed on another device blocks new commit, preserving acknowledged history',
      async () => {
        await sql('update public.foods set kcal=200 where id=$1', [chicken])
        const pending = payload.map((i, n) => ({ ...i, id: id(200 + n) }))
        await assert.rejects(store.addEntries(pending), ConflictError)
        assert.equal(store.state().entries.length, 2)
        assert.equal(dayTotal(store.state().entries, '2026-10-14').kcal, 262)
        assert.equal((await sql('select id from public.diary_entries')).length, 2)
      },
    )
  } finally {
    await db.close()
  }
})

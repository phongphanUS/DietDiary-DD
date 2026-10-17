// Executable audit of desired behavior. Known failures remain visible rather
// than being encoded as passing expectations. No hosted writes/provider calls.
import assert from 'node:assert/strict'
import { readFile, mkdir, writeFile } from 'node:fs/promises'
import { PGlite } from '@electric-sql/pglite'
import {
  parseFoodDraft,
  parseDraftRequest,
  draftTotals,
  draftDate,
  resolveLibrary,
  type FoodDraft,
  type FoodDraftItem,
  type LibraryDraftFood,
} from '../supabase/functions/_shared/food-draft.ts'
import { createFoodDraftHandler } from '../supabase/functions/_shared/food-draft-handler.ts'
import { createFoodDraftApi, FoodDraftApiError } from '../src/data/supabase/food-draft.ts'
import {
  editDraftItem,
  libraryEntriesFromDraft,
  readyLibraryItem,
} from '../src/domain/natural-draft.ts'
import type { SupabaseClient } from '@supabase/supabase-js'

const uid = (n: number) => '60000000-0000-4000-8000-' + String(n).padStart(12, '0')
const owner = uid(1),
  rowId = uid(2),
  foodId = uid(3),
  requestId = uid(4)
const results: { id: string; group: string; scenario: string; passed: boolean; error?: string }[] =
  []
async function check(group: string, scenario: string, run: () => unknown | Promise<unknown>) {
  const id = 'E' + String(results.length + 1).padStart(3, '0')
  try {
    await run()
    results.push({ id, group, scenario, passed: true })
  } catch (error) {
    results.push({
      id,
      group,
      scenario,
      passed: false,
      error: error instanceof Error ? error.message : String(error),
    })
  }
}
function item(patch: Partial<FoodDraftItem> = {}): FoodDraftItem {
  return {
    id: rowId,
    name: 'Cơm trắng',
    quantity: 150,
    unit: 'g',
    portionLabel: '',
    preparation: '',
    preparationOrigin: 'unknown',
    quantityOrigin: 'specified',
    basisQuantity: 100,
    basisUnit: 'g',
    nutrition: { kcal: 200, protein: 10, carbs: 20, fat: 8 },
    assumptions: [],
    source: 'ai-estimate',
    foodId: null,
    foodVersion: null,
    ...patch,
  }
}
function draft(items = [item()], patch: Partial<FoodDraft> = {}): FoodDraft {
  return {
    version: 1,
    intent: 'append',
    date: '2026-10-15',
    items,
    questions: [],
    message: '',
    ...patch,
  }
}
function food(name = 'Cơm trắng', patch: Partial<LibraryDraftFood> = {}): LibraryDraftFood {
  return {
    id: foodId,
    name,
    description: '',
    version: 1,
    basisQuantity: 100,
    basisUnit: 'g',
    servingLabel: '',
    nutrition: { kcal: 120, protein: 3, carbs: 26, fat: 1 },
    ...patch,
  }
}
function model(d = draft()) {
  return { ...d, items: d.items.map((i) => ({ ...i, id: null })) }
}
function request(patch: Record<string, unknown> = {}) {
  return {
    requestId,
    text: '150g cơm trắng',
    date: '2026-10-15',
    today: '2026-10-15',
    previous: null,
    ...patch,
  }
}
function harness(
  options: {
    foods?: readonly LibraryDraftFood[]
    rawRows?: unknown
    providerBody?: unknown
    providerStatus?: number
    authStatus?: number
    google?: boolean
    libraryStatus?: number
    noKey?: boolean
    timeout?: boolean
    gate?: Promise<void>
    started?: () => void
  } = {},
) {
  const calls: { url: string; init?: RequestInit }[] = []
  const events: unknown[] = []
  let time = Date.parse('2026-10-15T12:00:00Z'),
    nextId = 20
  const fetcher: typeof fetch = async (input, init) => {
    const url = String(input)
    calls.push({ url, init })
    if (url.includes('/auth/v1/user'))
      return Response.json(
        { id: owner, email: 'fixture@example.test' },
        { status: options.authStatus ?? 200 },
      )
    if (url.includes('/rpc/can_use')) return Response.json(options.google ?? true)
    if (url.includes('/rest/v1/foods'))
      return Response.json(
        options.rawRows ??
          (options.foods ?? [food()]).map((f) => ({
            id: f.id,
            name: f.name,
            description: f.description,
            version: f.version,
            basis_quantity: f.basisQuantity,
            basis_unit: f.basisUnit,
            serving_label: f.servingLabel,
            kcal: f.nutrition.kcal,
            protein_g: f.nutrition.protein,
            carbs_g: f.nutrition.carbs,
            fat_g: f.nutrition.fat,
          })),
        { status: options.libraryStatus ?? 200 },
      )
    if (url.includes('googleapis')) {
      options.started?.()
      if (options.gate) await options.gate
      if (options.timeout) throw new DOMException('Fixture timeout', 'TimeoutError')
      return Response.json(
        options.providerBody ?? {
          status: 'completed',
          steps: [
            { type: 'model_output', content: [{ type: 'text', text: JSON.stringify(model()) }] },
          ],
        },
        { status: options.providerStatus ?? 200 },
      )
    }
    throw new Error('Unexpected request: ' + url)
  }
  const env: Record<string, string> = {
    SUPABASE_URL: 'https://fixture.supabase.co',
    SUPABASE_ANON_KEY: 'fixture-public',
    ...(options.noKey ? {} : { GEMINI_API_KEY: 'fixture-key' }),
  }
  const handler = createFoodDraftHandler({
    env: (k) => env[k],
    fetch: fetcher,
    now: () => time,
    makeId: () => uid(nextId++),
    log: (e) => events.push(e),
  })
  const send = (patch: Record<string, unknown> = {}, init: RequestInit = {}) =>
    handler(
      new Request('https://fixture.supabase.co/functions/v1/food-draft', {
        method: 'POST',
        headers: {
          Authorization: 'Bearer fixture-jwt',
          'Content-Type': 'application/json',
          Origin: 'http://127.0.0.1:5173',
        },
        body: JSON.stringify(request(patch)),
        ...init,
      }),
    )
  return {
    handler,
    send,
    calls,
    events,
    advance: (ms = 6000) => {
      time += ms
    },
    providerCount: () => calls.filter((c) => c.url.includes('googleapis')).length,
  }
}

// Unit/basis matrix: absolute numeric oracle, not a copy of resolver logic.
for (const unit of ['g', 'ml', 'serving'] as const)
  for (const basis of [0.5, 1, 30, 100])
    for (const quantity of [0.01, 0.5, 1, 30, 68, 100, 150.25, 1000])
      await check('Scale', unit + ': basis=' + basis + ', quantity=' + quantity, () => {
        const nutrition = {
          kcal: 2 * basis,
          protein: 0.1 * basis,
          carbs: 0.2 * basis,
          fat: 0.08 * basis,
        }
        const n = draftTotals(
          draft([item({ quantity, unit, basisQuantity: basis, basisUnit: unit, nutrition })]),
        )
        assert.equal(n.missing, 0)
        for (const [key, perUnit] of Object.entries({
          kcal: 2,
          protein: 0.1,
          carbs: 0.2,
          fat: 0.08,
        }))
          assert.ok(Math.abs(n.total[key as keyof typeof n.total] - perUnit * quantity) <= 1e-8)
      })
for (const patch of [
  { quantity: null },
  { unit: null },
  { basisQuantity: null },
  { basisUnit: null },
  { nutrition: null },
  { unit: 'ml' as const },
])
  await check('Scale', 'Missing stays missing: ' + JSON.stringify(patch), () => {
    const n = draftTotals(draft([item(patch)]))
    assert.equal(n.missing, 1)
    assert.equal(n.total.kcal, 0) // partial sum, never an assertion of zero nutrition.
  })
await check('Scale', 'Known zero macros remain zero', () => {
  assert.deepEqual(
    draftTotals(draft([item({ nutrition: { kcal: 0, protein: 0, carbs: 0, fat: 0 } })])).total,
    { kcal: 0, protein: 0, carbs: 0, fat: 0 },
  )
})
await check('Scale', 'Mixed known/unknown rows expose missing count and partial total', () => {
  const n = draftTotals(draft([item(), item({ id: uid(5), nutrition: null })]))
  assert.equal(n.total.kcal, 300)
  assert.equal(n.missing, 1)
})
await check('Scale', 'Accepted extreme quantity must not throw during preview render', () => {
  const d = parseFoodDraft(draft([item({ quantity: 1000000 })]))
  assert.doesNotThrow(() => draftTotals(d))
})
await check('Scale', 'Accepted tiny basis must not overflow during preview render', () => {
  const d = parseFoodDraft(draft([item({ basisQuantity: 1e-300 })]))
  assert.doesNotThrow(() => draftTotals(d))
})
await check('Scale', 'Physically impossible protein 200g per 100g needs rejection/flag', () => {
  assert.throws(() =>
    parseFoodDraft(draft([item({ nutrition: { kcal: 800, protein: 200, carbs: 0, fat: 0 } })])),
  )
})

const positive = [
  ['com trang', 'Cơm trắng'],
  ['  CƠM   TRẮNG  ', 'Cơm trắng'],
  ['trang com', 'Cơm trắng'],
  ['phi le uc ga song', 'Ức gà phi lê sống'],
  ['file uc ga song', 'Ức gà phi lê sống'],
  ['fillet uc ga song', 'Ức gà phi lê sống'],
  ['dui toi ga phi le khong da', 'Phi lê đùi tỏi không da sống'],
  ['oishi bi do', 'Oishi Bí đỏ màu cam'],
  ['sua khong duong', 'Sữa không đường'],
  ['cơm,trắng', 'Cơm trắng'],
]
for (const [query, source] of positive)
  await check('Matching', 'Unique equivalent: ' + query + ' -> ' + source, () => {
    const r = resolveLibrary(draft([item({ name: query })]), [food(source)], null).items[0]
    assert.equal(r.resolution?.status, 'matched')
    assert.equal(r.foodId, foodId)
  })
for (const [query, source] of [
  ['Oishi bí đao', 'Oishi bí đỏ màu cam'],
  ['Ức gà', 'Ức gà và cơm'],
  ['Sữa không đường', 'Sữa có đường'],
  ['Đùi vịt', 'Đùi gà'],
  ['Đùi tỏi vịt', 'Đùi tỏi gà'],
  ['Thịt heo', 'Thịt bò'],
  ['Sữa tươi', 'Sữa bột'],
  ['Cà phê đen', 'Cà phê sữa'],
  ['Bơ', 'Bò'],
  ['Cà', 'Cá'],
  ['Đỗ', 'Đỏ'],
])
  await check('Matching', 'Must not auto substitute: ' + query + ' -> ' + source, () => {
    const r = resolveLibrary(draft([item({ name: query })]), [food(source)], null).items[0]
    assert.notEqual(r.resolution?.status, 'matched')
  })
await check('Matching', 'Multiple color variants require choice', () => {
  const r = resolveLibrary(
    draft([item({ name: 'Oishi bí đỏ' })]),
    [food('Oishi bí đỏ màu cam'), food('Oishi bí đỏ màu xanh', { id: uid(5) })],
    null,
  )
  assert.equal(r.items[0].resolution?.status, 'choice')
  assert.equal(r.items[0].nutrition, null)
})
await check(
  'Matching',
  'Exact spelling should win over another food with same accent-free name',
  () => {
    const r = resolveLibrary(
      draft([item({ name: 'Bơ' })]),
      [food('Bơ'), food('Bò', { id: uid(5) })],
      null,
    )
    assert.equal(r.items[0].foodId, foodId)
  },
)
await check('Matching', 'Archived food is never suggested/selected', () => {
  const archived = { ...food(), archived: true }
  const r = resolveLibrary(draft(), [archived], null)
  assert.equal(r.items[0].resolution?.status, 'new')
})
await check('Matching', 'Candidate list capped at five, full list remains selectable', () => {
  const foods = Array.from({ length: 8 }, (_, n) => food('Cơm trắng', { id: uid(30 + n) }))
  const d = resolveLibrary(draft(), foods, null)
  assert.equal(d.items[0].resolution?.candidates.length, 5)
  assert.equal(
    resolveLibrary(d, foods, d, [{ itemId: rowId, foodId: uid(37) }]).items[0].foodId,
    uid(37),
  )
})
for (const [preparation, source] of [
  ['sống', 'Ức gà luộc'],
  ['luộc', 'Ức gà sống'],
  ['chiên', 'Ức gà luộc'],
  ['khô', 'Mì trứng tươi'],
  ['không da', 'Ức gà có da'],
])
  await check('Preparation', preparation + ' must conflict with ' + source, () => {
    const r = resolveLibrary(
      draft([
        item({
          name: source.split(' ').slice(0, 2).join(' '),
          preparation,
          preparationOrigin: 'specified',
        }),
      ]),
      [food(source)],
      null,
    ).items[0]
    assert.notEqual(r.resolution?.status, 'matched')
  })
for (const prep of ['luộc', 'chiên', 'nướng'])
  await check('Preparation', 'Inferred ' + prep + ' must not override stored raw source', () => {
    const r = resolveLibrary(
      draft([item({ name: 'Ức gà', preparation: prep, preparationOrigin: 'inferred' })]),
      [food('Ức gà sống')],
      null,
    ).items[0]
    assert.equal(r.resolution?.status, 'matched')
    assert.equal(r.preparation, '')
  })

for (const value of [-1, 0, 1000001, NaN, Infinity, '150', undefined])
  await check('Validation', 'Reject quantity ' + String(value), () => {
    assert.throws(() => parseFoodDraft(draft([item({ quantity: value as number })])))
  })
for (const field of ['kcal', 'protein', 'carbs', 'fat'] as const)
  for (const value of [-1, NaN, Infinity, null, '1', 100001])
    await check('Validation', 'Reject ' + field + '=' + String(value), () => {
      assert.throws(() =>
        parseFoodDraft(
          draft([
            item({
              nutrition: { ...item().nutrition!, [field]: value } as FoodDraftItem['nutrition'],
            }),
          ]),
        ),
      )
    })
for (const date of [
  '2026-02-29',
  '2026-02-30',
  '2026-13-01',
  '15/10/2026',
  '',
  '2026-10-15T00:00:00Z',
])
  await check('Validation', 'Reject date ' + date, () => assert.throws(() => draftDate(date)))
for (const date of ['2024-02-29', '2026-12-31', '2027-01-01'])
  await check('Validation', 'Accept calendar date ' + date, () =>
    assert.equal(draftDate(date), date),
  )
for (const value of [
  null,
  [],
  {},
  { ...draft(), version: 2 },
  draft([item(), item()]),
  draft([item({ name: '' })]),
  draft(Array.from({ length: 11 }, (_, n) => item({ id: uid(20 + n) }))),
])
  await check('Validation', 'Reject invalid draft ' + JSON.stringify(value).slice(0, 70), () =>
    assert.throws(() => parseFoodDraft(value)),
  )
for (const patch of [
  { text: '' },
  { text: 'x'.repeat(2001) },
  { action: 'save' },
  { debug: 'true' },
  { requestId: 'no' },
  { action: 'resolve', previous: null },
  { selections: [{ itemId: rowId, foodId }] },
])
  await check('Validation', 'Reject invalid request ' + JSON.stringify(patch).slice(0, 70), () =>
    assert.throws(() => parseDraftRequest(request(patch))),
  )

await check('Amendment', 'Update quantity preserves row ID and source basis', () => {
  const d = resolveLibrary(draft(), [food()], null)
  const edited = editDraftItem(d, rowId, { quantity: 100 })
  assert.equal(edited.items[0].id, rowId)
  assert.equal(draftTotals(edited).total.kcal, 120)
  assert.equal(d.items[0].quantity, 150)
})
await check('Amendment', 'Switch g/ml clears quantity and prevents commit', () => {
  const d = editDraftItem(resolveLibrary(draft(), [food()], null), rowId, { unit: 'ml' })
  assert.equal(d.items[0].quantity, null)
  assert.equal(readyLibraryItem(d.items[0]), false)
})
await check('Amendment', 'Model update cannot invent a new row', () => {
  assert.throws(() =>
    parseFoodDraft(model(draft(undefined, { intent: 'update' })), () => uid(50), [rowId]),
  )
})
await check('Amendment', 'Append cannot remove existing row', () => {
  assert.throws(() => parseFoodDraft(model(), () => uid(50), [rowId]))
})
await check('Amendment', 'Clarify cannot remove or add rows', () => {
  assert.throws(() => parseFoodDraft({ ...model(), intent: 'clarify' }, () => uid(50), [rowId]))
})
await check('Amendment', 'Clarify must not silently alter quantity with same ID', () => {
  const changed = parseFoodDraft(
    draft([item({ quantity: 500 })], { intent: 'clarify' }),
    () => uid(50),
    [rowId],
  )
  assert.equal(changed.items[0].quantity, item().quantity)
})
await check(
  'Amendment',
  'Source change recomputes from new basis, not already-scaled totals',
  () => {
    const f = food('Cơm trắng', {
      basisQuantity: 30,
      nutrition: { kcal: 147, protein: 2, carbs: 19, fat: 7 },
    })
    const d = resolveLibrary(draft([item({ quantity: 68 })]), [food(), { ...f, id: uid(5) }], null)
    const r = resolveLibrary(d, [food(), { ...f, id: uid(5) }], d, [
      { itemId: rowId, foodId: uid(5) },
    ])
    assert.equal(r.items[0].quantity, 68)
    assert.equal(draftTotals(r).total.kcal, 333.2)
  },
)
await check(
  'Amendment',
  'A selected compound food survives the original short name on quantity-only edit',
  () => {
    const f = food('Bánh bao thịt heo trứng muối', { basisQuantity: 1, basisUnit: 'serving' })
    const input = draft([item({ name: 'Bánh bao trứng muối', quantity: 0.5, unit: 'serving' })])
    const selected = resolveLibrary(input, [f], input, [{ itemId: rowId, foodId }])
    assert.equal(selected.items[0].resolution?.status, 'matched')
    const edited = resolveLibrary(
      draft([item({ name: 'Bánh bao trứng muối', quantity: 1, unit: 'serving' })], {
        intent: 'update',
      }),
      [f],
      selected,
    )
    assert.equal(edited.items[0].foodId, foodId)
  },
)
await check('Commit', 'Stable IDs, selected-only rows, no AI nutrition sent', () => {
  const d = resolveLibrary(draft([item(), item({ id: uid(5), name: 'Phở bò' })]), [food()], null)
  const payload = libraryEntriesFromDraft(d, new Set())
  assert.equal(payload.length, 1)
  assert.deepEqual(libraryEntriesFromDraft(d, new Set()), payload)
  assert.equal('nutrition' in payload[0], false)
})
await check('Commit', 'Unchecking all rows cannot commit', () => {
  assert.throws(() =>
    libraryEntriesFromDraft(resolveLibrary(draft(), [food()], null), new Set([rowId])),
  )
})

for (const [label, options, expected] of [
  ['invalid session', { authStatus: 401 }, 401],
  ['non-Google', { google: false }, 403],
  ['missing key', { noKey: true }, 503],
  ['library unavailable', { libraryStatus: 503 }, 502],
  ['empty library', { foods: [] }, 200],
  [
    '500 foods',
    { foods: Array.from({ length: 500 }, (_, n) => food('Cơm trắng', { id: uid(n + 100) })) },
    200,
  ],
  [
    '501 foods',
    { foods: Array.from({ length: 501 }, (_, n) => food('Cơm trắng', { id: uid(n + 100) })) },
    422,
  ],
] as const)
  await check('API', label, async () => {
    const h = harness(options)
    assert.equal((await h.send()).status, expected)
    if (expected !== 200) assert.equal(h.providerCount(), 0)
  })
for (const [label, body] of [
  ['missing schema', {}],
  ['truncated provider', { status: 'in_progress', steps: [] }],
  [
    'invalid JSON',
    {
      status: 'completed',
      steps: [{ type: 'model_output', content: [{ type: 'text', text: '{' }] }],
    },
  ],
  [
    'markdown fenced JSON',
    {
      status: 'completed',
      steps: [{ type: 'model_output', content: [{ type: 'text', text: '~~~json\n{}\n~~~' }] }],
    },
  ],
])
  await check('API', 'Bad provider output: ' + label, async () => {
    assert.notEqual((await harness({ providerBody: body }).send()).status, 200)
  })
for (const status of [400, 403, 429, 500, 503])
  await check('API', 'Provider HTTP ' + status + ' calls once, never paid fallback', async () => {
    const h = harness({ providerStatus: status })
    assert.equal((await h.send()).status, status === 429 ? 429 : 502)
    assert.equal(h.providerCount(), 1)
  })
await check('API', 'Timeout returns 504 and releases busy state', async () => {
  const h = harness({ timeout: true })
  assert.equal((await h.send()).status, 504)
  h.advance()
  assert.equal((await h.send({ requestId: uid(6) })).status, 504)
})
await check('API', 'Identical retry uses cache; changed content with same ID rejects', async () => {
  const h = harness()
  assert.equal((await h.send()).status, 200)
  assert.equal((await h.send()).status, 200)
  assert.equal(h.providerCount(), 1)
  assert.equal((await h.send({ text: '200g cơm' })).status, 409)
})
await check('API', 'Resolve works without Gemini key and after provider quota error', async () => {
  for (const options of [{ noKey: true }, { providerStatus: 429 }]) {
    const h = harness(options)
    const response = await h.send({
      action: 'resolve',
      previous: draft(),
      selections: [{ itemId: rowId, foodId }],
    })
    assert.equal(response.status, 200)
    assert.equal(h.providerCount(), 0)
  }
})
await check('API', 'Resolve keeps version and exact own source nutrition', async () => {
  const h = harness({ foods: [food('Cơm trắng', { version: 9 })] })
  const result = await (
    await h.send({ action: 'resolve', previous: draft(), selections: [{ itemId: rowId, foodId }] })
  ).json()
  assert.equal(result.items[0].foodVersion, 9)
  assert.equal(draftTotals(result).total.kcal, 180)
})
await check('API', 'Foreign selection is rejected; missing row is rejected', async () => {
  const h = harness()
  assert.equal(
    (
      await h.send({
        action: 'resolve',
        previous: draft(),
        selections: [{ itemId: rowId, foodId: uid(99) }],
      })
    ).status,
    403,
  )
  assert.equal(
    (
      await h.send({
        action: 'resolve',
        previous: draft(),
        selections: [{ itemId: uid(99), foodId }],
      })
    ).status,
    400,
  )
  assert.equal(h.providerCount(), 0)
})
await check('API', 'CORS unapproved origin, wrong method, missing bearer rejected', async () => {
  const h = harness()
  assert.equal((await h.send({}, { headers: { Origin: 'https://unapproved.test' } })).status, 403)
  assert.equal((await h.send({}, { method: 'GET', body: undefined })).status, 405)
  assert.equal((await h.send({}, { headers: { 'Content-Type': 'application/json' } })).status, 401)
  assert.equal(h.calls.length, 0)
})
await check('API', 'Concurrent resolve must not unlock a running analysis', async () => {
  let release!: () => void, started!: () => void
  const gate = new Promise<void>((r) => {
    release = r
  })
  const reached = new Promise<void>((r) => {
    started = r
  })
  const h = harness({ gate, started })
  const first = h.send()
  await reached
  try {
    assert.equal(
      (await h.send({ requestId: uid(7), action: 'resolve', previous: draft() })).status,
      200,
    )
    assert.equal((await h.send({ requestId: uid(8) })).status, 429)
    assert.equal(h.providerCount(), 1)
  } finally {
    release()
    await first
  }
})
await check('API', 'Cached preview must be revalidated when library source changes', async () => {
  const foods = [food()]
  const h = harness({ foods })
  assert.equal((await h.send()).status, 200)
  foods[0].version = 2
  foods[0].nutrition.kcal = 200
  const r = await (await h.send()).json()
  assert.equal(r.items[0].foodVersion, 2)
})
await check('API', 'Missing database nutrition is not converted from null to zero', async () => {
  const h = harness({
    rawRows: [
      {
        id: foodId,
        name: 'Cơm trắng',
        description: '',
        version: 1,
        basis_quantity: 100,
        basis_unit: 'g',
        serving_label: '',
        kcal: null,
        protein_g: null,
        carbs_g: null,
        fat_g: null,
      },
    ],
  })
  assert.notEqual((await h.send()).status, 200)
})
await check(
  'API',
  'One unrelated DB-valid high-kcal basis must not block the entire library',
  async () => {
    const h = harness({
      foods: [
        food(),
        food('Món cơ sở lớn', {
          id: uid(99),
          basisQuantity: 100000,
          nutrition: { kcal: 100001, protein: 5000, carbs: 10000, fat: 2000 },
        }),
      ],
    })
    assert.equal((await h.send()).status, 200)
  },
)
await check('API client', 'Preserve short 429 error and countdown', async () => {
  const client = {
    functions: {
      invoke: async () => ({
        data: null,
        error: {
          context: Response.json({
            error: 'Chờ 5 giây',
            code: 'AI_RETRY_WAIT',
            retryAfterSeconds: 5,
          }),
        },
      }),
    },
  } as unknown as SupabaseClient
  await assert.rejects(
    createFoodDraftApi(client)(request()),
    (e: unknown) =>
      e instanceof FoodDraftApiError && e.code === 'AI_RETRY_WAIT' && e.retryAfterSeconds === 5,
  )
})
await check('API client', 'Long but valid error retains rate-limit code/countdown', async () => {
  const client = {
    functions: {
      invoke: async () => ({
        data: null,
        error: {
          context: Response.json({
            error: 'x'.repeat(600),
            code: 'AI_RETRY_WAIT',
            retryAfterSeconds: 5,
          }),
        },
      }),
    },
  } as unknown as SupabaseClient
  await assert.rejects(
    createFoodDraftApi(client)(request()),
    (e: unknown) =>
      e instanceof FoodDraftApiError && e.code === 'AI_RETRY_WAIT' && e.retryAfterSeconds === 5,
  )
})
await check(
  'Privacy',
  'Provider receives no identities/library IDs/photos or privileged keys',
  async () => {
    const h = harness()
    await h.send({ debug: true })
    const call = h.calls.find((c) => c.url.includes('googleapis'))!
    const body = JSON.parse(String(call.init?.body))
    assert.equal(body.tools, undefined)
    assert.equal(body.store, false)
    for (const forbidden of ['fixture@example.test', foodId, 'photo_path', 'fixture-public'])
      assert.equal(body.input.includes(forbidden), false)
    const log = JSON.stringify(h.events)
    assert.equal(log.includes('fixture-key'), false)
    assert.equal(log.includes('150g cơm trắng'), false)
  },
)

// Actual PostgreSQL behavior in WASM; no hosted database or Google session.
const db = new PGlite()
let dbId = 1000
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
  await db.query('insert into auth.users values ($1),($2)', [owner, uid(9)])
  await db.query("insert into auth.identities values ($1,'google'),($2,'google')", [owner, uid(9)])
  await db.query(
    "insert into public.foods(id,user_id,name,basis_quantity,basis_unit,kcal,protein_g,carbs_g,fat_g) values($1,$2,'Cơm',100,'g',200,10,20,8),($3,$4,'Món khác',100,'g',100,5,10,2)",
    [foodId, owner, uid(10), uid(9)],
  )
  async function sql(query: string, params: unknown[] = []) {
    await db.exec('begin; set local role authenticated;')
    try {
      await db.query("select set_config('request.jwt.claim.sub',$1,true)", [owner])
      const r = await db.query(query, params)
      await db.exec('commit;')
      return r.rows as Record<string, unknown>[]
    } catch (e) {
      await db.exec('rollback;')
      throw e
    }
  }
  const row = (patch = {}) => ({
    id: uid(dbId++),
    food_id: foodId,
    food_version: 1,
    quantity: 150,
    diary_date: '2026-10-15',
    ...patch,
  })
  const rpc = (items: unknown) =>
    sql('select * from public.add_library_entries($1::jsonb)', [JSON.stringify(items)])
  for (const value of [
    null,
    {},
    [],
    [row({ quantity: 0 })],
    [row({ quantity: -1 })],
    [row({ quantity: '150' })],
    [row({ diary_date: '2026-02-30' })],
    [row(), row({ diary_date: '2026-10-14' })],
    [row({ food_id: uid(10) })],
    Array.from({ length: 31 }, () => row()),
  ])
    await check(
      'Database',
      'Invalid batch rejected atomically: ' + JSON.stringify(value).slice(0, 80),
      async () => {
        const before = await sql('select id from public.diary_entries order by id')
        await assert.rejects(rpc(value))
        assert.deepEqual(await sql('select id from public.diary_entries order by id'), before)
      },
    )
  await check('Database', 'Duplicate row IDs cannot create partial group', async () => {
    const one = row()
    await assert.rejects(rpc([one, one]))
  })
  await check(
    'Database',
    'Two identical foods with separate IDs are legitimate meals; retry stable',
    async () => {
      const rows = [row(), row({ quantity: 70 })]
      await rpc(rows)
      await rpc(rows)
      assert.equal((await sql('select id from public.diary_entries')).length, 2)
      await assert.rejects(rpc([{ ...rows[0], quantity: 200 }]), /Retry conflicts/)
    },
  )
  await check('Database', 'A bad second line rolls back a good first line', async () => {
    const before = await sql('select id from public.diary_entries order by id')
    await assert.rejects(rpc([row(), row({ food_id: uid(10) })]))
    assert.deepEqual(await sql('select id from public.diary_entries order by id'), before)
  })
  await check(
    'Database',
    'Food edit prevents new commit but does not rewrite acknowledged retry snapshot',
    async () => {
      const one = row()
      const first = await rpc([one])
      await sql('update public.foods set kcal=400 where id=$1', [foodId])
      await assert.rejects(rpc([row()]), /Food changed/)
      const retry = await rpc([one])
      assert.deepEqual(retry[0].snapshot, first[0].snapshot)
    },
  )
} finally {
  await db.close()
}

// Optional replay of owner-supplied local traces. This re-executes resolution
// and scaling; it is not a new provider request or proof of language coverage.
const logFile = new URL('../artifacts/ai-debug.jsonl', import.meta.url)
let traces: Record<string, unknown>[] = []
try {
  traces = (await readFile(logFile, 'utf8'))
    .trim()
    .split('\n')
    .filter(Boolean)
    .map((line) => JSON.parse(line) as Record<string, unknown>)
} catch (error) {
  if (!(error instanceof Error && 'code' in error && error.code === 'ENOENT')) throw error
}
const observedFoods = new Map<string, LibraryDraftFood>()
for (const trace of traces) {
  if (!trace.finalDraft) continue
  for (const i of parseFoodDraft(trace.finalDraft).items)
    if (
      i.source === 'library' &&
      i.foodId &&
      i.foodVersion &&
      i.basisQuantity &&
      i.basisUnit &&
      i.nutrition
    )
      observedFoods.set(i.foodId, {
        id: i.foodId,
        name: i.name,
        description: '',
        version: i.foodVersion,
        basisQuantity: i.basisQuantity,
        basisUnit: i.basisUnit,
        servingLabel: '',
        nutrition: i.nutrition,
      })
}
let replayCount = 0
for (const [index, trace] of traces.entries()) {
  if (!trace.finalDraft || !trace.aiDraft || trace.operation === 'resolve') continue
  const expected = parseFoodDraft(trace.finalDraft)
  if (!expected.items.some((i) => i.resolution)) continue
  const previous = trace.previousDraft ? parseFoodDraft(trace.previousDraft) : null
  await check('Trace replay', 'Recorded successful AI analysis #' + (index + 1), () => {
    const r = resolveLibrary(parseFoodDraft(trace.aiDraft), [...observedFoods.values()], previous)
    assert.deepEqual(
      r.items.map((i) => ({
        id: i.id,
        foodId: i.foodId,
        quantity: i.quantity,
        status: i.resolution?.status,
      })),
      expected.items.map((i) => ({
        id: i.id,
        foodId: i.foodId,
        quantity: i.quantity,
        status: i.resolution?.status,
      })),
    )
    assert.deepEqual(draftTotals(r), draftTotals(expected))
  })
  replayCount++
}

for (const [index, trace] of traces.entries()) {
  if (
    trace.operation !== 'resolve' ||
    !trace.previousDraft ||
    !trace.finalDraft ||
    !Array.isArray(trace.selections) ||
    !trace.selections.length
  )
    continue
  await check('Trace replay', 'Recorded explicit source selection #' + (index + 1), () => {
    const expected = parseFoodDraft(trace.finalDraft)
    const previous = parseFoodDraft(trace.previousDraft)
    const selections = parseDraftRequest({
      requestId,
      text: 'Chọn nguồn',
      date: expected.date,
      today: expected.date,
      previous,
      action: 'resolve',
      selections: trace.selections,
    }).selections
    const resolved = resolveLibrary(previous, [...observedFoods.values()], previous, selections)
    assert.deepEqual(
      resolved.items.map((i) => ({
        id: i.id,
        foodId: i.foodId,
        quantity: i.quantity,
        status: i.resolution?.status,
      })),
      expected.items.map((i) => ({
        id: i.id,
        foodId: i.foodId,
        quantity: i.quantity,
        status: i.resolution?.status,
      })),
    )
    assert.deepEqual(draftTotals(resolved), draftTotals(expected))
  })
  replayCount++
}

await mkdir(new URL('../artifacts/', import.meta.url), { recursive: true })
const summary = {
  executedAt: new Date().toISOString(),
  mode: 'local-code/mock-provider/PGlite',
  total: results.length,
  passed: results.filter((r) => r.passed).length,
  failed: results.filter((r) => !r.passed).length,
  replayCount,
  cases: results,
}
await writeFile(
  new URL('../artifacts/ai-edge-audit-results.json', import.meta.url),
  JSON.stringify(summary, null, 2),
)
console.log(JSON.stringify({ ...summary, cases: undefined }, null, 2))
for (const r of results.filter((r) => !r.passed))
  console.log(r.id + ' [' + r.group + '] ' + r.scenario + '\n' + r.error)
if (summary.failed) process.exitCode = 1

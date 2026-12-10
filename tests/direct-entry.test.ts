import assert from 'node:assert/strict'
import test from 'node:test'
import { parseDirectDraft, type DirectDraft } from '../src/domain/direct-entry.ts'
import { dayTotal, makeEntry, validState } from '../src/domain/nutrition.ts'
import { loadState, saveState } from '../src/data/storage.ts'
import { diaryDatabase, other, owner, stranger } from './fixtures/diary-db.ts'

const id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'
const foodId = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'
const date = '2026-11-29'
const macros = { kcal: 200, protein: 10, carbs: 20, fat: 0 }
const draft: DirectDraft = {
  name: 'Món nhập tay',
  date,
  basisQuantity: '100',
  basisUnit: 'g',
  quantity: '150',
  nutrition: { kcal: '200', protein: '10', carbs: '20', fat: '0' },
}

test('direct form preserves entered kcal and zero, converts quantities and rejects blanks', () => {
  for (const basisUnit of ['g', 'ml'] as const) {
    const parsed = parseDirectDraft({ ...draft, basisUnit }, id)
    assert.equal(parsed.food?.basisUnit, basisUnit)
    assert.deepEqual(parsed.preview, { kcal: 300, protein: 15, carbs: 30, fat: 0 })
  }
  const portion = parseDirectDraft({ ...draft, quantity: '', basisUnit: 'serving' }, id)
  assert.equal(portion.quantity, 1)
  assert.equal(portion.food?.servingLabel, 'Phần đã ăn')
  assert.deepEqual(portion.preview, macros)
  const missing = parseDirectDraft(
    {
      ...draft,
      nutrition: { kcal: '200', protein: '', carbs: ' ', fat: '' },
    },
    id,
  )
  assert.deepEqual(Object.keys(missing.errors), ['protein', 'carbs', 'fat'])
  assert.equal(missing.food, undefined)
})

test('demo persists mixed entries, recalculates moved entries, and reloads after deletion', (t) => {
  const parsed = parseDirectDraft(draft, id)
  assert.ok(parsed.food && parsed.quantity)
  const food = { ...parsed.food, id: foodId }
  const older = makeEntry(food, 100, date, 'legacy-id')
  const entry = { ...makeEntry(parsed.food, parsed.quantity, date, id), foodId: null }
  const storage = new Map<string, string>()
  const oldStorage = Object.getOwnPropertyDescriptor(globalThis, 'localStorage')
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      setItem: (key: string, value: string) => storage.set(key, value),
      getItem: (key: string) => storage.get(key) ?? null,
    },
  })
  t.after(() => {
    if (oldStorage) Object.defineProperty(globalThis, 'localStorage', oldStorage)
    else Reflect.deleteProperty(globalThis, 'localStorage')
  })
  const state = { version: 1 as const, foods: [food], entries: [older, entry], targets: [] }
  assert.ok(saveState(state))
  assert.deepEqual(loadState(date).state, state)
  assert.equal(dayTotal(state.entries, date).kcal, 500)
  const moved = { ...entry, date: '2026-11-30', quantity: 50 }
  assert.ok(saveState({ ...state, entries: [older, moved] }))
  const after = loadState(date).state
  assert.equal(dayTotal(after.entries, date).kcal, 200)
  assert.equal(dayTotal(after.entries, moved.date).kcal, 100)
  assert.deepEqual(after.entries[1].snapshot, entry.snapshot)
  assert.ok(saveState({ ...after, entries: [older] }))
  assert.equal(dayTotal(loadState(date).state.entries, moved.date).kcal, 0)
})

test('direct RPC saves compatible snapshots with access control and safe retries', async (t) => {
  const { db, asUser } = await diaryDatabase()
  t.after(() => db.close())
  const write = (user: string | null, overrides: Record<string, unknown> = {}) => {
    const request = {
      id,
      date,
      quantity: 150,
      unit: 'g',
      name: 'Nhập tay',
      basisQuantity: 100,
      basisUnit: 'g',
      label: '',
      nutrition: macros,
      ...overrides,
    }
    return asUser(user, 'select * from public.add_direct_diary_entry($1,$2,$3,$4,$5,$6,$7,$8,$9)', [
      request.id,
      request.date,
      request.quantity,
      request.unit,
      request.name,
      request.basisQuantity,
      request.basisUnit,
      request.label,
      JSON.stringify(request.nutrition),
    ])
  }
  await assert.rejects(write(owner, { nutrition: { kcal: 200 } }), /are required/)
  await assert.rejects(write(owner, { nutrition: { ...macros, fat: -1 } }), /are required/)
  await assert.rejects(write(owner, { nutrition: { ...macros, fat: 'Infinity' } }), /are required/)
  await assert.rejects(write(owner, { quantity: 'NaN' }), /Invalid diary/)
  await assert.rejects(write(owner, { basisQuantity: 'Infinity' }), /are required/)
  await assert.rejects(write(owner, { unit: 'ml' }), /are required/)
  await assert.rejects(write(owner, { date: 'infinity' }), /Invalid diary/)
  await assert.rejects(write(owner, { basisQuantity: '1e-500' }), /range/)
  await assert.rejects(write(stranger), /Google/)
  await assert.rejects(write(null), /permission denied/)
  await assert.rejects(
    asUser(
      owner,
      'insert into public.diary_entries(diary_date,quantity,snapshot) values($1,1,$2)',
      [date, '{}'],
    ),
    /permission denied/,
  )
  const [saved] = await write(owner)
  assert.equal(saved.food_id, null)
  assert.equal((saved.snapshot as { id: string }).id, id)
  assert.ok(
    validState({
      version: 1,
      foods: [],
      targets: [],
      entries: [
        {
          id,
          date,
          quantity: 150,
          snapshot: saved.snapshot,
          createdAt: String(saved.created_at),
        },
      ],
    }),
  )
  assert.deepEqual(await write(owner), [saved])
  await assert.rejects(write(owner, { quantity: 50 }), /ID conflict/)
  await assert.rejects(write(other), /ID conflict/)
  assert.deepEqual(await asUser(owner, 'select id from public.foods'), [])
  assert.deepEqual(await asUser(other, 'select id from public.diary_entries'), [])
  assert.deepEqual(
    await asUser(other, 'update public.diary_entries set quantity=15 returning id'),
    [],
  )
  assert.deepEqual(await asUser(other, 'delete from public.diary_entries returning id'), [])

  await asUser(
    owner,
    `insert into public.foods(id,name,basis_quantity,basis_unit,kcal,protein_g,carbs_g,fat_g)
    values ($1,'Món thư viện',100,'g',200,10,20,8)`,
    [foodId],
  )
  await assert.rejects(
    asUser(owner, 'select * from public.add_library_entries($1::jsonb)', [
      JSON.stringify([{ id, food_id: foodId, quantity: 150, diary_date: date, food_version: 1 }]),
    ]),
    /Retry conflicts/,
  )
  const [linked] = await asUser(
    owner,
    'insert into public.diary_entries(food_id,diary_date,quantity) values($1,$2,150) returning *',
    [foodId, date],
  )
  assert.equal(linked.food_id, foodId)
  assert.equal((linked.snapshot as { name: string }).name, 'Món thư viện')
  await assert.rejects(
    asUser(owner, "update public.diary_entries set diary_date='infinity' where id=$1", [id]),
    /Invalid diary/,
  )
  const [moved] = await asUser(
    owner,
    'update public.diary_entries set quantity=50,diary_date=$2 where id=$1 returning *',
    [id, '2026-11-30'],
  )
  assert.equal(moved.quantity, '50')
  assert.deepEqual(moved.snapshot, saved.snapshot)
  assert.deepEqual(
    await asUser(owner, 'delete from public.diary_entries where id=$1 returning id', [id]),
    [{ id }],
  )
})

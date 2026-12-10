import assert from 'node:assert/strict'
import test from 'node:test'
import type { Food, DailyTarget } from '../src/domain/model.ts'
import { makeEntry } from '../src/domain/nutrition.ts'
import { CatalogChangedError, type CatalogWrite } from '../src/domain/nutrition-catalog.ts'
import { ConflictError } from '../src/data/supabase/repository.ts'
import {
  createOnlineStore,
  type Repository,
  type OnlineData,
} from '../src/data/supabase/online-store.ts'

const food: Food = {
  id: 'food',
  name: 'Món',
  basisQuantity: 100,
  basisUnit: 'g',
  servingLabel: '',
  nutrition: { kcal: 200, protein: 10, carbs: 20, fat: 8 },
  description: '',
  icon: 'leaf',
  source: 'manual',
  archived: false,
}
const initial = (): OnlineData => ({
  foods: [{ value: structuredClone(food), version: 5 }],
  entries: [],
  targets: [],
})

test('AI preview version không bị thay bằng baseline lúc confirm', async () => {
  const store = createOnlineStore(repository({}), initial())
  await assert.rejects(
    store.addEntries([
      {
        id: 'entry',
        foodId: food.id,
        quantity: 30,
        date: '2026-10-15',
        foodVersion: 4,
      },
    ]),
    /đã thay đổi/,
  )
  assert.equal(store.state().entries.length, 0)
})

test('preview mới hơn cache tải lại nguồn trước commit; gửi đúng version và không làm mất nhật ký server', async () => {
  let payload: unknown
  const refreshed = initial()
  refreshed.foods[0].version = 6
  refreshed.entries.push({ value: makeEntry(food, 10, '2026-10-14', 'old'), version: 1 })
  const store = createOnlineStore(
    repository({
      load: async () => refreshed,
      addEntries: async (items) => {
        payload = items
        return [
          { value: makeEntry(food, items[0].quantity, items[0].date, items[0].id), version: 1 },
        ]
      },
    }),
    initial(),
  )
  const items = [{ id: 'entry', foodId: food.id, quantity: 30, date: '2026-10-15', foodVersion: 6 }]
  const saved = await store.addEntries(items)
  assert.deepEqual(payload, items)
  assert.equal(saved.entries.length, 2)
})
function repository(overrides: Partial<Repository>): Repository {
  const fail = async () => {
    throw new Error('Unexpected API call')
  }
  return {
    userId: 'owner',
    load: fail,
    saveFood: fail,
    addEntry: fail,
    addDirectEntry: fail,
    hasPrivateCatalog: fail,
    searchCatalog: fail,
    getCatalogFood: fail,
    saveCatalog: fail,
    addEntries: fail,
    editEntry: fail,
    deleteEntry: fail,
    saveTarget: fail,
    ...overrides,
  }
}

test('online save waits for server, keeps server version and uses it for next edit', async () => {
  const versions: Array<number | undefined> = []
  const store = createOnlineStore(
    repository({
      saveFood: async (value, version) => {
        versions.push(version)
        return { value: { ...value, name: value.name.trim() }, version: (version ?? 0) + 1 }
      },
    }),
    initial(),
  )
  const before = store.state()
  const saved = await store.save({ ...before, foods: [{ ...food, name: ' Tên mới ' }] }, before)
  assert.equal(saved.foods[0].name, 'Tên mới')
  await store.save({ ...saved, foods: [{ ...saved.foods[0], archived: true }] }, saved)
  assert.deepEqual(versions, [5, 6])
})

test('entry uses canonical snapshot returned by server, not stale library snapshot', async () => {
  const entry = makeEntry(food, 150, '2026-10-13', 'entry')
  const store = createOnlineStore(
    repository({
      addEntry: async (id, foodId, quantity, date) => {
        assert.equal(foodId, food.id)
        return {
          value: makeEntry(
            { ...food, nutrition: { ...food.nutrition, kcal: 220 } },
            quantity,
            date,
            id,
          ),
          version: 1,
        }
      },
    }),
    initial(),
  )
  const before = store.state()
  const saved = await store.save({ ...before, entries: [entry] }, before)
  assert.equal(saved.entries[0].snapshot.nutrition.kcal, 220)
})

test('direct entry keeps its draft ID and uses the acknowledged row after retry', async () => {
  const draft = { ...makeEntry(food, 150, '2026-11-29', 'direct'), foodId: null }
  const ids: string[] = []
  const store = createOnlineStore(
    repository({
      addDirectEntry: async (value) => {
        ids.push(value.id)
        if (ids.length === 1) throw new Error('Lost response')
        return { value: { ...value, createdAt: '2026-12-01T00:00:00.000Z' }, version: 1 }
      },
      editEntry: async (id, quantity, date, version) => {
        assert.equal(id, draft.id)
        assert.equal(version, 1)
        return { value: { ...draft, quantity, date }, version: 2 }
      },
    }),
    initial(),
  )
  const before = store.state()
  const next = { ...before, entries: [draft] }
  await assert.rejects(store.save(next, before), /Lost response/)
  assert.deepEqual(store.state(), before)
  const saved = await store.save(next, before)
  assert.deepEqual(ids, ['direct', 'direct'])
  assert.equal(saved.entries[0].createdAt, '2026-12-01T00:00:00.000Z')
  const edited = await store.save(
    { ...saved, entries: [{ ...saved.entries[0], quantity: 75 }] },
    saved,
  )
  assert.equal(edited.entries[0].quantity, 75)
  assert.equal(edited.entries[0].foodId, null)
})

test('catalog saves retain both destinations and leave state untouched during review or retry', async () => {
  const source = { id: 'catalog-food', version: 2 }
  const requests: CatalogWrite[] = []
  const store = createOnlineStore(
    repository({
      saveCatalog: async (request) => {
        requests.push(request)
        if (request.selection.version !== source.version) throw new CatalogChangedError()
        if (request.destination === 'library') {
          if (requests.filter(({ id }) => id === request.id).length === 1)
            throw new Error('Lost response')
          return { food: { value: { ...food, id: request.id }, version: 1 } }
        }
        return {
          entry: {
            version: 1,
            value: {
              ...makeEntry(food, request.quantity, request.date, request.id),
              foodId: null,
            },
          },
        }
      },
    }),
    initial(),
  )
  const before = store.state()
  const copy = { destination: 'library' as const, id: 'copy', selection: source }
  await assert.rejects(
    store.saveCatalog({ ...copy, selection: { ...source, version: 1 } }),
    CatalogChangedError,
  )
  assert.deepEqual(store.state(), before)
  const entry = await store.saveCatalog({
    destination: 'diary',
    id: 'entry',
    selection: source,
    date: '2026-11-29',
    quantity: 150,
    unit: 'g',
  })
  assert.deepEqual(entry.foods, before.foods)
  assert.equal(entry.entries[0].foodId, null)

  const retry = { ...copy, id: 'retry' }
  await assert.rejects(store.saveCatalog(retry), /Lost response/)
  assert.deepEqual(store.state(), entry)
  const saved = await store.saveCatalog(retry)
  assert.deepEqual(requests.slice(-2), [retry, retry])
  assert.equal(saved.foods.length, before.foods.length + 1)
  assert.deepEqual(saved.entries, entry.entries)
})

test('conflict leaves acknowledged state untouched and does not invoke fallback storage', async () => {
  const store = createOnlineStore(
    repository({
      saveFood: async () => {
        throw new ConflictError()
      },
    }),
    initial(),
  )
  const before = store.state()
  await assert.rejects(
    store.save({ ...before, foods: [{ ...food, name: 'Changed' }] }, before),
    ConflictError,
  )
  assert.deepEqual(store.state(), before)
})

test('reject bulk replacement before touching API', async () => {
  const store = createOnlineStore(repository({}), initial())
  const before = store.state()
  await assert.rejects(store.save({ ...before, foods: [] }, before), /một bản ghi/)
  await assert.rejects(
    store.save(
      {
        ...before,
        foods: [{ ...food, name: 'New' }],
        entries: [makeEntry(food, 150, '2026-10-13', 'entry')],
      },
      before,
    ),
    /một bản ghi/,
  )
})

test('delete uses saved version; target edit uses its ID and version', async () => {
  const entry = makeEntry(food, 150, '2026-10-13', 'entry')
  const target: DailyTarget = {
    id: 'target',
    effectiveFrom: '2026-10-13',
    nutrition: food.nutrition,
    kcalMode: 'explicit',
  }
  const data = {
    ...initial(),
    entries: [{ value: entry, version: 4 }],
    targets: [{ value: target, version: 7 }],
  }
  const calls: unknown[] = []
  const store = createOnlineStore(
    repository({
      deleteEntry: async (id, version) => {
        calls.push([id, version])
      },
      saveTarget: async (value, version) => {
        calls.push([value.id, version])
        return { value, version: 8 }
      },
    }),
    data,
  )
  let before = store.state()
  await store.save({ ...before, entries: [] }, before)
  before = store.state()
  await store.save(
    { ...before, targets: [{ ...target, nutrition: { ...target.nutrition, kcal: 1800 } }] },
    before,
  )
  assert.deepEqual(calls, [
    ['entry', 4],
    ['target', 7],
  ])
})

test('pending save prevents concurrent actions from writing stale browser state', async () => {
  let finish: () => void = () => {}
  const pending = new Promise<void>((resolve) => {
    finish = resolve
  })
  const store = createOnlineStore(
    repository({
      saveFood: async (value) => {
        await pending
        return { value, version: 6 }
      },
    }),
    initial(),
  )
  const before = store.state()
  const first = store.save({ ...before, foods: [{ ...food, name: 'First' }] }, before)
  await assert.rejects(
    store.save({ ...before, foods: [{ ...food, name: 'Second' }] }, before),
    /đang được lưu/,
  )
  finish()
  await first
  assert.equal(store.state().foods[0].name, 'First')
})

test('batch uses saved food versions and merges canonical server snapshots idempotently', async () => {
  const request = { id: 'entry', foodId: food.id, quantity: 150, date: '2026-10-14' }
  const store = createOnlineStore(
    repository({
      addEntries: async (items) => {
        assert.equal(items[0].foodVersion, 5)
        return [
          { value: makeEntry(food, items[0].quantity, items[0].date, items[0].id), version: 1 },
        ]
      },
    }),
    initial(),
  )
  await store.addEntries([request])
  await store.addEntries([request])
  assert.equal(store.state().entries.length, 1)
})
test('failed batch leaves state intact and prevents concurrent saves until completion', async () => {
  let reject: (error: Error) => void = () => {}
  const pending = new Promise<never>((_resolve, fail) => {
    reject = fail
  })
  const store = createOnlineStore(repository({ addEntries: async () => pending }), initial())
  const before = store.state()
  const first = store.addEntries([
    { id: 'entry', foodId: food.id, quantity: 150, date: '2026-10-14' },
  ])
  await assert.rejects(store.addEntries([]), /đang được lưu/)
  reject(new ConflictError())
  await assert.rejects(first, ConflictError)
  assert.deepEqual(store.state(), before)
})

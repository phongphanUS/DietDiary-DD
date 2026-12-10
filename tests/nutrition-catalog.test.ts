import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'
import { catalogFoodFromRow, readCatalogOrigin } from '../src/domain/nutrition-catalog.ts'
import { diaryDatabase, other, owner, stranger } from './fixtures/diary-db.ts'

const cloneId = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc'
const diaryId = 'dddddddd-dddd-4ddd-8ddd-dddddddddddd'
const date = '2026-11-29'
const searchMigration = '20261207071548_improve_nutrition_catalog_search.sql'
const searchOptimization = '20261207075048_optimize_nutrition_catalog_search.sql'

test('catalog ranks the actual inventory, distinguishes typos and pages without overlap', async (t) => {
  const { db, asUser } = await diaryDatabase(
    '20261206090000_nutrition_catalog.sql',
    '20261206091000_seed_nutrition_catalog.sql',
    '20261207031215_filter_inconsistent_catalog_nutrition.sql',
    '20261207045814_private_nutrition_catalog.sql',
    searchMigration,
    searchOptimization,
  )
  t.after(() => db.close())
  const inventory = await readFile(
    new URL('../supabase/seed-data/usda-ingredients-2026-12-07.json', import.meta.url),
    'utf8',
  )
  const imported = await db.query(
    'select result, count(*)::int as total from app_private.import_nutrition_catalog($1) group by result',
    [inventory],
  )
  assert.deepEqual(imported.rows, [{ result: 'inserted', total: 1000 }])

  const pageSql = 'select public.search_nutrition_catalog_page($1,$2,$3) as page'
  type Page = {
    items: { id: string; name: string; variant: string }[]
    total: number
    approximate: boolean
  }
  async function search(query: string, offset = 0) {
    const [row] = await asUser(owner, pageSql, [query, false, offset])
    return row.page as Page
  }

  const first = await search('')
  const second = await search('', 24)
  const last = await search('', 1000)
  assert.equal(first.total, 1005)
  assert.equal(second.total, first.total)
  assert.equal(last.total, first.total)
  assert.deepEqual([first.items.length, second.items.length, last.items.length], [24, 24, 5])
  assert.equal(new Set([...first.items, ...second.items, ...last.items].map((r) => r.id)).size, 53)
  assert.equal((await search('', 1024)).items.length, 0)
  assert.deepEqual((await search('', -1)).items, first.items)
  assert.equal(
    (await asUser(owner, "select id from public.search_nutrition_catalog('')")).length,
    24,
  )
  assert.equal((await search('ức gà')).items[0]?.name, 'Ức gà')
  assert.equal((await search('uc ga')).items[0]?.name, 'Ức gà')
  const rawChicken = (await search('song uc ga')).items[0]
  assert.match(`${rawChicken?.name} ${rawChicken?.variant}`, /sống/i)
  assert.match((await search('uc ga khong da')).items[0]?.variant, /bỏ da/i)
  assert.equal((await search('ba chi lon')).items[0]?.name, 'Ba chỉ heo')
  assert.equal((await search('dau phu chien')).items[0]?.name, 'Đậu hũ')
  assert.match((await search('khoai lang luo')).items[0]?.variant, /Luộc/)
  assert.equal((await search('phở bò tái')).total, 0)
  assert.equal((await search('???')).total, 0)
  const typo = await search('khoia lang luoc')
  assert.equal(typo.approximate, true)
  assert.equal(typo.items[0]?.name, 'Khoai lang')
  assert.match(typo.items[0]?.variant, /Luộc/)
  assert.deepEqual(
    await asUser(owner, "select id from public.search_nutrition_catalog('khoia lang luoc')"),
    [],
  )
  assert.deepEqual(await asUser(stranger, pageSql, ['', false, 0]), [
    { page: { items: [], total: 0, approximate: false } },
  ])
  await assert.rejects(asUser(null, pageSql, ['', false, 0]), /permission denied/)
})

test('private catalog uses the granted Google identity for search and both save paths', async (t) => {
  const { db, asUser } = await diaryDatabase(
    '20261206090000_nutrition_catalog.sql',
    '20261206091000_seed_nutrition_catalog.sql',
    '20261207031215_filter_inconsistent_catalog_nutrition.sql',
    '20261207045814_private_nutrition_catalog.sql',
    searchMigration,
    searchOptimization,
  )
  t.after(() => db.close())
  const sample = {
    source_food_id: 'test-nin-1',
    source_reference_url:
      'https://viendinhduong.vn/vi/cong-cu-va-tien-ich/gia-tri-dinh-duong-mon-an',
    source_description: 'Nguồn kiểm thử',
    name: 'Phở mẫu riêng',
    variant: 'Khẩu phần kiểm thử',
    basis_quantity: 1,
    basis_unit: 'serving',
    serving_label: 'Tô',
    estimate_note: 'Mẫu kiểm thử',
    nutrition: { kcal: 120, protein: 8, carbs: 14, fat: 3 },
    published: true,
  }
  async function importPrivate(user: string, rows: unknown[]) {
    return (
      await db.query<{ result: string }>(
        'select result from app_private.import_nutrition_catalog($1::jsonb, $2::uuid)',
        [JSON.stringify(rows), user],
      )
    ).rows.map(({ result }) => result)
  }

  const access = 'select public.has_private_nutrition_catalog() as allowed'
  assert.deepEqual(await asUser(owner, access), [{ allowed: false }])
  await assert.rejects(importPrivate(owner, [sample]), /access must be granted/)
  for (const id of [owner, stranger])
    await db.query('insert into app_private.nutrition_catalog_access values ($1)', [id])
  assert.deepEqual(await asUser(owner, access), [{ allowed: true }])
  assert.deepEqual(await asUser(other, access), [{ allowed: false }])
  assert.deepEqual(await asUser(stranger, access), [{ allowed: false }])
  await assert.rejects(asUser(null, access), /permission denied/)
  assert.deepEqual(
    await asUser(owner, "select * from public.search_nutrition_catalog('', true)"),
    [],
  )
  assert.deepEqual(await importPrivate(owner, [sample]), ['inserted'])
  assert.deepEqual(await importPrivate(owner, [sample]), ['unchanged'])
  assert.deepEqual(
    await importPrivate(owner, [
      { ...sample, source_food_id: 'test-no-serving', serving_label: '' },
      { ...sample, source_food_id: 'test-missing', nutrition: { kcal: 120 } },
      { ...sample, source_food_id: 'test-mismatch', nutrition: { ...sample.nutrition, kcal: 15 } },
      {
        ...sample,
        source_food_id: 'test-url',
        source_reference_url: 'https://viendinhduong.vn.example.com/item',
      },
    ]),
    ['rejected', 'rejected', 'rejected', 'rejected'],
  )

  const privateSearch = "select * from public.search_nutrition_catalog('pho mau', true)"
  const [row] = await asUser(owner, privateSearch)
  const privateFood = catalogFoodFromRow(row)
  assert.equal(privateFood.basisUnit, 'serving')
  assert.equal(privateFood.servingLabel, sample.serving_label)
  assert.equal(privateFood.catalogOrigin.sourceProvider, 'nin')
  assert.equal(privateFood.catalogOrigin.sourceUrl, sample.source_reference_url)
  assert.equal(privateFood.catalogOrigin.version, 1)
  const pageSql = 'select public.search_nutrition_catalog_page($1,$2,0) as page'
  const privatePage = await asUser(owner, pageSql, ['', true])
  const page = privatePage[0].page as {
    items: Record<string, unknown>[]
    total: number
    approximate: boolean
  }
  assert.equal(page.total, 1)
  assert.equal(page.items.length, 1)
  assert.equal(page.approximate, false)
  assert.deepEqual(catalogFoodFromRow(page.items[0]), privateFood)
  for (const [user, scope] of [
    [owner, false],
    [other, true],
    [stranger, true],
  ] as const) {
    for (const query of ['pho mau', 'pho mua']) {
      assert.deepEqual(await asUser(user, pageSql, [query, scope]), [
        { page: { items: [], total: 0, approximate: false } },
      ])
    }
  }
  assert.equal(
    readCatalogOrigin({ ...privateFood.catalogOrigin, sourceUrl: 'https://example.com/' }),
    undefined,
  )
  for (const user of [other, stranger]) {
    assert.deepEqual(await asUser(user, privateSearch), [])
    assert.deepEqual(
      await asUser(user, 'select * from public.nutrition_catalog where id = $1', [row.id]),
      [],
    )
  }
  for (const query of [
    "select * from public.search_nutrition_catalog('pho mau')",
    "select * from public.search_nutrition_catalog('pho mau', false)",
  ]) {
    assert.deepEqual(await asUser(owner, query), [])
  }
  const [shared] = await asUser(
    owner,
    "select * from public.search_nutrition_catalog('uc ga song')",
  )
  assert.deepEqual(
    shared,
    (await asUser(other, "select * from public.search_nutrition_catalog('uc ga song')"))[0],
  )
  assert.ok(catalogFoodFromRow(shared).catalogOrigin.sourceUrl.endsWith('/171077/nutrients'))

  const clone = 'select (public.clone_catalog_food($1,$2,1)).catalog_origin as origin'
  const log = "select (public.add_catalog_diary_entry($1,$2,1,$3,2,'serving')).snapshot as snapshot"
  await assert.rejects(asUser(other, clone, [cloneId, row.id]), /unavailable/)
  await assert.rejects(asUser(other, log, [diaryId, row.id, date]), /unavailable/)
  const [cloned] = await asUser(owner, clone, [cloneId, row.id])
  assert.equal(readCatalogOrigin(cloned.origin)?.sourceUrl, sample.source_reference_url)
  const [logged] = await asUser(owner, log, [diaryId, row.id, date])
  const snapshot = logged.snapshot as { catalogOrigin: unknown; nutrition: unknown }
  assert.equal(readCatalogOrigin(snapshot.catalogOrigin)?.sourceProvider, 'nin')
  assert.deepEqual(snapshot.nutrition, sample.nutrition)
  assert.deepEqual(
    await asUser(other, 'select id from public.diary_entries where id = $1', [diaryId]),
    [],
  )

  await db.query('delete from app_private.nutrition_catalog_access where user_id = $1', [owner])
  assert.deepEqual(await asUser(owner, privateSearch), [])
  await assert.rejects(
    asUser(owner, clone, ['ffffffff-ffff-4fff-8fff-ffffffffffff', row.id]),
    /unavailable/,
  )
  assert.deepEqual(await asUser(owner, log, [diaryId, row.id, date]), [logged])
})

test('catalog filters implausible published macros on import and hides existing outliers', async (t) => {
  const { db, asUser } = await diaryDatabase('20261206090000_nutrition_catalog.sql')
  t.after(() => db.close())
  const base = {
    source_food_id: '900000',
    source_description: 'Catalog import test',
    name: 'Món kiểm tra',
    variant: 'Mẫu',
    basis_quantity: 100,
    basis_unit: 'g',
    published: true,
    nutrition: { kcal: 89, protein: 8, carbs: 45, fat: 4 },
  }
  async function ingest(items: unknown[]) {
    const { rows } = await db.query<{ result: string; detail: string | null }>(
      'select result, detail from app_private.import_nutrition_catalog($1::jsonb)',
      [JSON.stringify(items)],
    )
    return rows
  }
  assert.equal((await ingest([base]))[0].result, 'inserted')
  await db.exec(
    await readFile(
      new URL(
        '../supabase/migrations/20261207031215_filter_inconsistent_catalog_nutrition.sql',
        import.meta.url,
      ),
      'utf8',
    ),
  )
  assert.deepEqual(
    (
      await db.query(
        "select published, version from public.nutrition_catalog where source_food_id = '900000'",
      )
    ).rows,
    [{ published: false, version: 2 }],
  )
  assert.deepEqual(await asUser(owner, "select * from public.search_nutrition_catalog('')"), [])

  const cases = [
    base,
    { ...base, source_food_id: '900001', nutrition: { kcal: 100, protein: 3, carbs: 2, fat: 0 } },
    { ...base, source_food_id: '900002', nutrition: { kcal: 440, protein: 50, carbs: 60, fat: 0 } },
    {
      ...base,
      source_food_id: '900003',
      basis_quantity: 10,
      basis_unit: 'ml',
      nutrition: { kcal: 2, protein: 0, carbs: 3, fat: 0 },
    },
    {
      ...base,
      source_food_id: '900004',
      basis_quantity: 1,
      basis_unit: 'serving',
      serving_label: '1 tô',
      estimate_note: 'Khẩu phần tham khảo',
      nutrition: { kcal: 120, protein: 8, carbs: 14, fat: 3 },
    },
    {
      ...base,
      source_food_id: '900005',
      nutrition: { kcal: 89, protein: 1.09, carbs: 22.84, fat: 0.33 },
    },
  ]
  const results = await ingest(cases)
  assert.deepEqual(
    results.map(({ result }) => result),
    ['rejected', 'rejected', 'rejected', 'rejected', 'inserted', 'inserted'],
  )
  for (const row of results.slice(0, 4)) {
    assert.match(row.detail ?? '', /nutrition_catalog_published_nutrition_consistent/)
  }
  assert.deepEqual(
    (
      await db.query(
        "select source_food_id, nutrition->'kcal' as kcal from public.nutrition_catalog where published order by source_food_id",
      )
    ).rows,
    [
      { source_food_id: '900004', kcal: 120 },
      { source_food_id: '900005', kcal: 89 },
    ],
  )
})

test('shared catalog imports verified data, isolates accounts, and writes compatible snapshots', async (t) => {
  const { db, asUser } = await diaryDatabase(
    '20261206090000_nutrition_catalog.sql',
    '20261206091000_seed_nutrition_catalog.sql',
  )
  t.after(() => db.close())
  const seed = JSON.parse(
    await readFile(new URL('../src/data/nutrition-catalog-seed.json', import.meta.url), 'utf8'),
  )
  const search = (id: string | null, query = '') =>
    asUser(id, 'select * from public.search_nutrition_catalog($1)', [query])
  const ingest = async (rows: unknown[]) =>
    (
      await db.query<{ result: string }>(
        'select * from app_private.import_nutrition_catalog($1::jsonb)',
        [JSON.stringify(rows)],
      )
    ).rows
  const original = await search(owner, 'Ức gà')
  assert.equal(original.length, 2)
  assert.deepEqual(await search(other, 'uc ga'), original)
  assert.deepEqual(
    await search(owner, 'uc ga sống'),
    original.filter((row) => row.source_food_id === '171077'),
  )
  assert.deepEqual(
    await search(owner, 'uc ga nuong'),
    original.filter((row) => row.source_food_id === '171477'),
  )
  for (const missing of ['phở bò tái', 'Oishi bí đỏ', '***'])
    assert.deepEqual(await search(owner, missing), [])
  assert.equal((await search(owner)).length, seed.length)
  assert.deepEqual(await search(stranger), [])
  await assert.rejects(search(null), /permission denied/)
  const [raw] = original.filter((row) => row.source_food_id === '171077')
  assert.deepEqual(raw.nutrition, seed[0].nutrition)
  assert.ok(raw.source_url === 'https://fdc.nal.usda.gov/food-details/171077/nutrients')
  assert.equal(
    (
      await db.query(
        "select indexname from pg_indexes where indexname='nutrition_catalog_published_terms'",
      )
    ).rows.length,
    1,
  )
  for (const cmd of [
    'update public.nutrition_catalog set published=false',
    'delete from public.nutrition_catalog',
    "insert into public.nutrition_catalog(source_food_id) values ('1')",
    "select * from app_private.import_nutrition_catalog('[]')",
    "insert into public.foods(catalog_origin) values ('{}')",
  ])
    await assert.rejects(asUser(owner, cmd), /permission denied/)
  assert.deepEqual(
    (await ingest(seed)).map((row) => row.result),
    Array(seed.length).fill('unchanged'),
  )
  assert.deepEqual(
    (await ingest([{ ...seed[0], source_food_id: '404', nutrition: { kcal: 100 } }])).map(
      (row) => row.result,
    ),
    ['rejected'],
  )
  const testBatch = Array.from({ length: 25 }, (_, index) => ({
    ...seed[0],
    source_food_id: String(900000 + index),
    name: `Món thử lô ${index}`,
  }))
  await assert.rejects(ingest(Array(1001).fill(testBatch[0])), /Expected 1 to 1000/)
  assert.ok((await ingest(testBatch)).every((row) => row.result === 'inserted'))
  const limited = await search(owner, 'mon thu lo')
  assert.equal(limited.length, 24)
  assert.ok(limited.every((row) => (row.nutrition as { carbs: number }).carbs === 0))

  const clone = (user: string, version = 1, id = cloneId) =>
    asUser(user, 'select * from public.clone_catalog_food($1,$2,$3)', [id, raw.id, version])
  const log = (user: string, version = 1, amount = 150, unit = 'g', id = diaryId) =>
    asUser(user, 'select * from public.add_catalog_diary_entry($1,$2,$3,$4,$5,$6)', [
      id,
      raw.id,
      version,
      date,
      amount,
      unit,
    ])
  await assert.rejects(log(stranger), /Google/)
  await assert.rejects(log(owner, 1, 150, 'ml'), /Invalid diary/)
  const [entry] = await log(owner)
  assert.equal(entry.food_id, null)
  assert.equal(Number(entry.quantity), 150)
  const snapshot = entry.snapshot as {
    basisQuantity: number
    nutrition: { kcal: number; protein: number; carbs: number; fat: number }
    catalogOrigin: { sourceFoodId: string; version: number }
  }
  assert.equal((snapshot.nutrition.kcal * Number(entry.quantity)) / snapshot.basisQuantity, 180)
  assert.equal(snapshot.catalogOrigin.sourceFoodId, '171077')
  assert.equal(snapshot.catalogOrigin.version, 1)
  assert.deepEqual(await asUser(owner, 'select id from public.foods'), [])
  const [copy] = await clone(owner)
  assert.deepEqual(copy.catalog_origin, snapshot.catalogOrigin)
  assert.deepEqual(await asUser(other, 'select id from public.foods'), [])
  assert.deepEqual(await asUser(other, 'select id from public.diary_entries'), [])
  await assert.rejects(clone(other), /ID conflict/)
  const otherCopyId = 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee'
  const otherEntryId = 'ffffffff-ffff-4fff-8fff-ffffffffffff'
  assert.equal((await clone(other, 1, otherCopyId))[0].id, otherCopyId)
  assert.equal((await log(other, 1, 50, 'g', otherEntryId))[0].id, otherEntryId)
  assert.deepEqual(await asUser(other, 'select id from public.foods'), [{ id: otherCopyId }])
  assert.deepEqual(await asUser(other, 'select id from public.diary_entries'), [
    { id: otherEntryId },
  ])
  assert.deepEqual(await asUser(owner, 'select id from public.foods'), [{ id: cloneId }])
  assert.deepEqual(await asUser(owner, 'select id from public.diary_entries'), [{ id: diaryId }])
  await asUser(
    owner,
    "update public.foods set name='Món cá nhân',kcal=130,servings=$2 where id=$1",
    [cloneId, JSON.stringify([{ id: 'one', label: '1 miếng', quantity: 125 }])],
  )
  assert.deepEqual(await search(owner, 'uc ga'), original)
  assert.equal((await clone(owner))[0].name, 'Món cá nhân')

  assert.deepEqual(
    (await ingest([{ ...seed[0], nutrition: { ...seed[0].nutrition, kcal: 121 } }])).map(
      (row) => row.result,
    ),
    ['updated'],
  )
  const [updated] = await search(other, 'uc ga song')
  assert.equal(updated.id, raw.id)
  assert.equal(updated.version, 2)
  await assert.rejects(clone(owner, 1, diaryId), /changed or is unavailable/)
  await assert.rejects(log(other, 1, 150, 'g', cloneId), /changed or is unavailable/)
  assert.deepEqual(await log(owner), [entry])
  assert.equal((await clone(owner))[0].name, 'Món cá nhân')
  await assert.rejects(log(owner, 2), /ID conflict/)
  await assert.rejects(log(owner, 1, 50), /ID conflict/)
  await ingest([{ ...seed[0], published: false }])
  assert.deepEqual(await search(owner, 'ức gà sống'), [])
  assert.deepEqual(await log(owner), [entry])
  assert.equal((await asUser(owner, 'select id from public.diary_entries')).length, 1)
  assert.equal((await asUser(owner, 'select id from public.foods')).length, 1)
})

import assert from 'node:assert/strict'
import test from 'node:test'
import {
  resolveLibrary,
  draftTotals,
  parseFoodDraft,
  type FoodDraft,
  type LibraryDraftFood,
} from '../supabase/functions/_shared/food-draft.ts'
import {
  editDraftItem,
  libraryEntriesFromDraft,
  readyLibraryItem,
} from '../src/domain/natural-draft.ts'
const id = '50000000-0000-4000-8000-000000000001'
const foodId = '50000000-0000-4000-8000-000000000002'
const unknownId = '50000000-0000-4000-8000-000000000003'
const food: LibraryDraftFood = {
  id: foodId,
  name: 'Oishi Bí đỏ màu cam',
  description: '',
  version: 5,
  basisQuantity: 30,
  basisUnit: 'g',
  servingLabel: '',
  nutrition: { kcal: 147, protein: 2, carbs: 19, fat: 7 },
}
function draft(): FoodDraft {
  return {
    version: 1,
    date: '2026-10-15',
    message: '',
    questions: [],
    items: [
      {
        id,
        name: 'Oishi bí đỏ',
        quantity: 68,
        unit: 'g',
        portionLabel: 'một gói',
        preparation: '',
        quantityOrigin: 'specified',
        basisQuantity: 100,
        basisUnit: 'g',
        nutrition: { kcal: 999, protein: 0, carbs: 0, fat: 0 },
        assumptions: [],
        source: 'ai-estimate',
        foodId: null,
        foodVersion: null,
      },
    ],
  }
}
test('confirm mang version/ID nguồn và giữ retry; món AI mới không được ghi lén', () => {
  const current = resolveLibrary(draft(), [food], null)
  current.items.push({
    ...draft().items[0],
    id: unknownId,
    name: 'Món mới',
    resolution: { status: 'new', reason: '', candidates: [] },
  })
  const first = libraryEntriesFromDraft(current, new Set())
  assert.deepEqual(first, [{ id, foodId, foodVersion: 5, quantity: 68, date: current.date }])
  assert.deepEqual(libraryEntriesFromDraft(current, new Set()), first)
  assert.throws(() => libraryEntriesFromDraft(current, new Set([id])), /ít nhất/)
})
test('form sửa lượng/ngày từ cơ sở nguồn, giữ ID, không double scale hoặc tự đổi g/ml', () => {
  const current = resolveLibrary(draft(), [food], null)
  const changed = editDraftItem(current, id, { quantity: 30 })
  assert.equal(draftTotals(changed).total.kcal, 147)
  assert.equal(changed.items[0].id, id)
  assert.equal(current.items[0].quantity, 68)
  const wrongUnit = editDraftItem(changed, id, { unit: 'ml' })
  assert.equal(wrongUnit.items[0].quantity, null)
  assert.equal(readyLibraryItem(wrongUnit.items[0]), false)
  assert.throws(() => editDraftItem(current, id, { quantity: -1 }))
  assert.equal(
    libraryEntriesFromDraft(parseFoodDraft({ ...changed, date: '2026-10-14' }), new Set())[0].date,
    '2026-10-14',
  )
})
test('chọn tên gần giữ lượng/ID và lấy macro nguồn; sửa lượng không bỏ qua xung đột chế biến', () => {
  const unclear = { ...draft(), items: [{ ...draft().items[0], name: 'Oishi bí đao' }] }
  const preview = resolveLibrary(unclear, [food], null)
  assert.equal(readyLibraryItem(preview.items[0]), false)
  const resolved = resolveLibrary(preview, [food], preview, [{ itemId: id, foodId }])
  assert.equal(resolved.items[0].id, id)
  assert.equal(resolved.items[0].quantity, 68)
  assert.equal(resolved.items[0].basisQuantity, 30)
  assert.equal(readyLibraryItem(resolved.items[0]), true)
  const raw = { ...food, name: 'Ức gà sống', description: 'sống' }
  const conflict = resolveLibrary(
    { ...draft(), items: [{ ...draft().items[0], name: 'Ức gà', preparation: 'luộc' }] },
    [raw],
    null,
  )
  assert.equal(readyLibraryItem(editDraftItem(conflict, id, { quantity: 50 }).items[0]), false)
})

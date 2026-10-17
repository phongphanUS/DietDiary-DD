import assert from 'node:assert/strict'
import test from 'node:test'
import type { Food } from '../src/domain/model.ts'
import {
  dayTotal,
  derivedKcal,
  eggDemo,
  localDate,
  makeEntry,
  scaleNutrition,
  shiftDate,
  targetForDate,
  validState,
} from '../src/domain/nutrition.ts'

const food: Food = {
  id: 'test-food',
  name: 'Món kiểm chứng',
  basisQuantity: 100,
  basisUnit: 'g',
  servingLabel: '',
  nutrition: { kcal: 200, protein: 10, carbs: 20, fat: 8 },
  description: '',
  icon: 'leaf',
  source: 'manual',
  archived: false,
}
const near = (actual: number, expected: number) =>
  assert.ok(Math.abs(actual - expected) < 1e-9, `${actual} != ${expected}`)

test('scale dinh dưỡng theo g và giữ kcal nguồn khác 4/4/9', () => {
  assert.deepEqual(scaleNutrition(food, 150), { kcal: 300, protein: 15, carbs: 30, fat: 12 })
})
test('ml và khẩu phần dùng chính cơ sở của món', () => {
  assert.equal(scaleNutrition({ ...food, basisUnit: 'ml' }, 250).kcal, 500)
  assert.equal(
    scaleNutrition({ ...food, basisQuantity: 1, basisUnit: 'serving', servingLabel: 'cái' }, 0.5)
      .kcal,
    100,
  )
})
test('snapshot giữ tên/số liệu cũ khi thư viện thay đổi', () => {
  const mutable = structuredClone(food)
  const entry = makeEntry(mutable, 150, '2026-10-13', '1')
  mutable.name = 'Tên mới'
  mutable.nutrition.kcal = 220
  assert.equal(entry.snapshot.name, 'Món kiểm chứng')
  assert.equal(dayTotal([entry], '2026-10-13').kcal, 300)
  assert.equal(scaleNutrition(mutable, 150).kcal, 330)
})
test('tổng đúng ngày, giữ độ chính xác trước làm tròn', () => {
  const precise = { ...food, nutrition: { kcal: 100.4, protein: 1.24, carbs: 0, fat: 0 } }
  const a = makeEntry(precise, 100, '2026-10-12', 'a')
  const b = makeEntry(precise, 100, '2026-10-12', 'b')
  const c = makeEntry(food, 150, '2026-10-13', 'c')
  near(dayTotal([a, b, c], '2026-10-12').kcal, 200.8)
  near(dayTotal([a, b, c], '2026-10-12').protein, 2.48)
  assert.equal(dayTotal([a, b, c], '2026-10-13').kcal, 300)
  assert.equal(dayTotal([a, b, c], '2026-10-11').kcal, 0)
})
test('mục tiêu 4/4/9 và lịch sử ngày hiệu lực', () => {
  assert.equal(derivedKcal({ protein: 100, carbs: 200, fat: 60 }), 1740)
  const old = {
    id: 'old',
    effectiveFrom: '2026-10-01',
    nutrition: food.nutrition,
    kcalMode: 'derived' as const,
  }
  const next = {
    ...old,
    id: 'next',
    effectiveFrom: '2026-10-13',
    nutrition: { ...food.nutrition, kcal: 1800 },
    kcalMode: 'explicit' as const,
  }
  assert.equal(targetForDate([next, old], '2026-10-12')?.id, 'old')
  assert.equal(targetForDate([old, next], '2026-10-13')?.nutrition.kcal, 1800)
  assert.equal(targetForDate([old, next], '2026-09-30'), undefined)
})
test('ngày địa phương ở mốc UTC đổi ngày và chuyển tháng', () => {
  assert.equal(localDate(new Date('2026-10-12T18:00:00Z')), '2026-10-13')
  assert.equal(localDate(new Date('2026-10-12T16:59:00Z')), '2026-10-12')
  assert.equal(shiftDate('2026-10-01', -1), '2026-09-30')
  assert.equal(shiftDate('2028-02-28', 1), '2028-02-29')
})
test('chặn lượng không hợp lệ và ngày không tồn tại', () => {
  for (const amount of [0, -1, Infinity, NaN]) assert.throws(() => scaleNutrition(food, amount))
  assert.throws(() => scaleNutrition({ ...food, basisQuantity: 0 }, 100))
  assert.throws(() => makeEntry(food, 100, '2026-02-30', 'bad'))
  assert.throws(() => derivedKcal({ protein: -1, carbs: 0, fat: 0 }))
})
test('ví dụ trứng có vỏ và lượng dầu được chỉnh đúng', () => {
  const n = eggDemo(3, 50, 10)
  near(n.kcal, 278.76)
  near(n.protein, 16.5792)
  near(n.carbs, 0.9504)
  near(n.fat, 22.5532)
  near(eggDemo(3, 50, 5).kcal, n.kcal - 45)
})
test('validation dữ liệu lưu từ chối số liệu thiếu/ngày sai', () => {
  const state = {
    version: 1,
    foods: [food],
    entries: [makeEntry(food, 100, '2026-10-13', 'a')],
    targets: [],
  }
  assert.equal(validState(state), true)
  assert.equal(
    validState({ ...state, foods: [{ ...food, nutrition: { ...food.nutrition, carbs: null } }] }),
    false,
  )
  assert.equal(
    validState({ ...state, entries: [{ ...state.entries[0], date: '2026-02-30' }] }),
    false,
  )
  assert.equal(validState({ ...state, version: 2 }), false)
  assert.equal(
    validState({ ...state, entries: [{ ...state.entries[0], quantity: Number.MAX_VALUE }] }),
    false,
  )
})

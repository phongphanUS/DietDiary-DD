import assert from 'node:assert/strict'
import test from 'node:test'
import { calculateMacros } from '../src/domain/macros.ts'
import { calculateTdee } from '../src/domain/tdee.ts'

test('70 kg and 2000 kcal: independent references for all three goals', () => {
  for (const [goal, protein, fat, carbs] of [
    ['lose', 126, 59.5, 240.125],
    ['maintain', 126, 70, 216.5],
    ['gain', 133, 70, 209.5],
  ] as const) {
    const result = calculateMacros({ goal, weightKg: 70, targetKcal: 2000 })
    assert.deepEqual(result, { kcal: 2000, protein, fat, carbs })
    assert.equal(result.protein * 4 + result.fat * 9 + result.carbs * 4, 2000)
  }
})

test('macro calculation uses adjusted target calories rather than maintenance TDEE', () => {
  const tdee = calculateTdee({
    age: 25,
    heightCm: 170,
    weightKg: 65,
    sex: 'male',
    activity: 'sedentary',
    goal: 'lose',
    adjustmentKcal: 300,
  })
  const result = calculateMacros({ goal: 'lose', weightKg: 65, targetKcal: tdee.targetKcal })
  assert.equal(result.kcal, 1611)
  assert.equal(result.carbs, 161.4375)
})

test('fractional weights and calories retain precision', () => {
  const result = calculateMacros({ goal: 'maintain', weightKg: 65.25, targetKcal: 2000.125 })
  assert.equal(result.protein, 65.25 * 1.8)
  assert.equal(result.fat, 65.25)
  assert.ok(Math.abs(result.protein * 4 + result.fat * 9 + result.carbs * 4 - 2000.125) < 1e-10)
})

test('zero remaining calories is valid; insufficient calories never produce negative carbs', () => {
  assert.equal(calculateMacros({ goal: 'lose', weightKg: 70, targetKcal: 1039.5 }).carbs, 0)
  assert.throws(
    () => calculateMacros({ goal: 'lose', weightKg: 70, targetKcal: 1039.4 }),
    /không đủ/,
  )
})

test('reject invalid goal, weight and calorie inputs', () => {
  for (const patch of [
    { weightKg: NaN },
    { weightKg: Infinity },
    { weightKg: 0 },
    { weightKg: 501 },
    { targetKcal: NaN },
    { targetKcal: Infinity },
    { targetKcal: 0 },
    { targetKcal: 100001 },
    { goal: 'unknown' },
    { goal: 'toString' },
  ]) {
    assert.throws(() =>
      calculateMacros({ goal: 'lose', weightKg: 70, targetKcal: 2000, ...patch } as Parameters<
        typeof calculateMacros
      >[0]),
    )
  }
})

import assert from 'node:assert/strict'
import test from 'node:test'
import { calculateTdee, type TdeeInput } from '../src/domain/tdee.ts'

const input: TdeeInput = {
  sex: 'male',
  age: 25,
  heightCm: 170,
  weightKg: 65,
  activity: 'sedentary',
  goal: 'maintain',
  adjustmentKcal: 0,
}

test('Mifflin male: independent reference calculation and maintenance', () => {
  const result = calculateTdee(input)
  assert.equal(result.restingKcal, 1592.5)
  assert.equal(result.tdeeKcal, 1911)
  assert.equal(result.targetKcal, 1911)
})
test('Mifflin female uses -161 and supports fractional measurements', () => {
  const result = calculateTdee({
    ...input,
    sex: 'female',
    age: 30,
    heightCm: 165.5,
    weightKg: 60.5,
  })
  assert.equal(result.restingKcal, 1328.375)
  assert.equal(result.tdeeKcal, 1594.05)
})
test('five activity presets multiply unrounded resting calories', () => {
  for (const [activity, expected] of [
    ['sedentary', 1911],
    ['light', 2189.6875],
    ['moderate', 2468.375],
    ['active', 2747.0625],
    ['very-active', 3025.75],
  ] as const)
    assert.equal(calculateTdee({ ...input, activity }).tdeeKcal, expected)
})
test('user adjustment changes goal calories but never TDEE', () => {
  assert.equal(calculateTdee({ ...input, goal: 'lose', adjustmentKcal: 300 }).targetKcal, 1611)
  assert.equal(calculateTdee({ ...input, goal: 'gain', adjustmentKcal: 250 }).targetKcal, 2161)
  assert.equal(calculateTdee({ ...input, goal: 'maintain', adjustmentKcal: 250 }).targetKcal, 1911)
  assert.equal(calculateTdee({ ...input, goal: 'lose', adjustmentKcal: 300 }).tdeeKcal, 1911)
})
test('reject missing enums, nonfinite inputs, minors and nonpositive goal', () => {
  for (const invalid of [
    { age: 17 },
    { age: 25.5 },
    { heightCm: NaN },
    { weightKg: Infinity },
    { sex: '' },
    { activity: '' },
    { goal: 'unknown' },
    { adjustmentKcal: -1 },
    { goal: 'lose', adjustmentKcal: 1911 },
    { goal: 'gain', adjustmentKcal: 100000 },
  ])
    assert.throws(() => calculateTdee({ ...input, ...invalid } as TdeeInput))
})

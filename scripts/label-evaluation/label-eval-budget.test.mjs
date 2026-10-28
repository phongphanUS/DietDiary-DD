import test from 'node:test'
import assert from 'node:assert/strict'
import { reserve, settle } from './label-eval-budget.mjs'

test('reserve blocks a request before exceeding the batch cap', () => {
  assert.equal(reserve({ entries: [], apiCapUsd: 0.001 }, 'one', 1000, 4096), null)
})
test('unknown usage keeps the full reservation', () => {
  const entry = reserve({ entries: [], apiCapUsd: 1 }, 'one', 1000, 4096)
  assert.equal(settle(entry, null).chargedUsd, entry.reservedUsd)
})
test('retry is rejected, including after a pending request', () => {
  assert.throws(
    () => reserve({ entries: [{ id: 'one', reservedUsd: 0.001 }], apiCapUsd: 1 }, 'one', 100, 100),
    /already_attempted/,
  )
})
test('reasoning is already included in output, never charged twice', () => {
  const entry = reserve({ entries: [], apiCapUsd: 1 }, 'one', 1000, 4096)
  assert.equal(settle(entry, { input: 1000, output: 500, thinking: 300 }).chargedUsd, 0.0008)
})
test('unexpected token counts force a stop', () => {
  const entry = reserve({ entries: [], apiCapUsd: 1 }, 'one', 1000, 4096)
  assert.equal(settle(entry, { input: 1001, output: 20 }).status, 'token_bound_exceeded_stop')
})

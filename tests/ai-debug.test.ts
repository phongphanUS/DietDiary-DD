import assert from 'node:assert/strict'
import test from 'node:test'
import type { SupabaseClient } from '@supabase/supabase-js'
import { createAiDebugEntry } from '../src/domain/ai-debug.ts'
import { createFoodDraftApi } from '../src/data/supabase/food-draft.ts'
import {
  parseDraftRequest,
  type DraftRequest,
  type FoodDraft,
} from '../supabase/functions/_shared/food-draft.ts'
const requestId = '30000000-0000-4000-8000-000000000001'
function draft(kcal = 200): FoodDraft {
  return {
    version: 1,
    date: '2026-10-14',
    message: '',
    questions: [],
    items: [
      {
        id: requestId,
        name: 'Món fixture',
        quantity: 150,
        unit: 'g',
        portionLabel: '',
        preparation: '',
        quantityOrigin: 'specified',
        basisQuantity: 100,
        basisUnit: 'g',
        nutrition: { kcal, protein: 10, carbs: 20, fat: 8 },
        assumptions: [],
        source: 'ai-estimate',
        foodId: null,
        foodVersion: null,
      },
    ],
  }
}
function request(): DraftRequest {
  return {
    requestId,
    text: '150 g món fixture',
    date: '2026-10-14',
    today: '2026-10-14',
    previous: null,
    debug: true,
  }
}
test('debug chụp input/vòng sửa/kcal AI và cuối độc lập, không serialize credential ngoài schema', () => {
  const input = {
    ...request(),
    previous: draft(100),
    authorization: 'Bearer forbidden-client-token',
  }
  const result = {
    ...draft(120),
    secretKey: 'forbidden-secret-key',
    debug: {
      version: 1 as const,
      model: 'fixture-model',
      promptVersion: 'fixture-v1',
      responseText: '{}',
      aiDraft: draft(200),
    },
  }
  const log = createAiDebugEntry(input, result, null, 123.4, '2026-10-14T00:00:00Z')
  assert.equal(log.input, '150 g món fixture')
  assert.equal(log.aiTotals?.total.kcal, 300)
  assert.equal(log.finalTotals?.total.kcal, 180)
  assert.equal(log.previousDraft?.items[0].nutrition?.kcal, 100)
  result.items[0].nutrition!.kcal = 999
  input.previous.items[0].nutrition!.kcal = 999
  assert.equal(log.finalDraft?.items[0].nutrition?.kcal, 120)
  assert.equal(log.previousDraft?.items[0].nutrition?.kcal, 100)
  assert.equal(JSON.stringify(log).includes('forbidden'), false)
})
test('log lỗi giữ thiếu kết quả là null và che credential vô tình dán vào input', () => {
  const log = createAiDebugEntry(
    { ...request(), text: 'phở sb_secret_fixtureprivate Bearer fixture-token' },
    null,
    { code: 'AI_PROVIDER_TIMEOUT', message: 'timeout' },
    50000,
  )
  assert.equal(log.aiTotals, null)
  assert.equal(log.finalTotals, null)
  assert.equal(log.input.includes('fixtureprivate'), false)
  assert.equal(log.input.includes('fixture-token'), false)
  assert.equal(log.error?.code, 'AI_PROVIDER_TIMEOUT')
})
test('trace không bị gửi lại trong previous; client giữ metadata debug tách khỏi FoodDraft', async () => {
  const response = {
    ...draft(120),
    debug: {
      version: 1,
      model: 'fixture-model',
      promptVersion: 'fixture-v1',
      responseText: '{}',
      aiDraft: draft(200),
    },
  }
  let body: unknown
  const client = {
    functions: {
      invoke: async (_name: string, options: { body: unknown }) => {
        body = options.body
        return { data: response, error: null }
      },
    },
  } as unknown as SupabaseClient
  const result = await createFoodDraftApi(client)({ ...request(), previous: response })
  assert.equal(result.debug?.aiDraft?.items[0].nutrition?.kcal, 200)
  assert.equal(result.items[0].nutrition?.kcal, 120)
  const sent = parseDraftRequest(body)
  assert.equal(sent.debug, true)
  assert.equal('debug' in sent.previous!, false)
})

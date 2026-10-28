import assert from 'node:assert/strict'
import test from 'node:test'
import {
  LABEL_MODEL,
  LABEL_MAX_OUTPUT,
  labelCostVnd,
  labelInputBound,
  labelKcal,
  parseLabelDraft,
  type LabelDraft,
} from '../supabase/functions/_shared/nutrition-label.ts'
import { inspectLabelDataUrl } from '../supabase/functions/_shared/label-image.ts'
import { createNutritionLabelHandler } from '../supabase/functions/_shared/nutrition-label-handler.ts'

const owner = '11111111-1111-4111-8111-111111111111'
const requestId = '22222222-2222-4222-8222-222222222222'
const fixture: LabelDraft = {
  name: 'Sữa',
  basisQuantity: 100,
  basisUnit: 'ml',
  servingLabel: null,
  kcal: 64,
  energyKj: null,
  proteinG: 3,
  carbsG: 5,
  fatG: 3.5,
  needsReview: false,
  issues: [],
}
function png(width = 640, height = 480) {
  // Header-only fixture for the mocked provider; never presented as a real OCR image.
  const bytes = new Uint8Array(33),
    view = new DataView(bytes.buffer)
  bytes.set([137, 80, 78, 71, 13, 10, 26, 10])
  view.setUint32(8, 13)
  bytes.set([73, 72, 68, 82], 12)
  view.setUint32(16, width)
  view.setUint32(20, height)
  return 'data:image/png;base64,' + Buffer.from(bytes).toString('base64')
}
const request = (
  body: unknown = { requestId, image: png() },
  auth = true,
  origin = 'https://localhost',
) =>
  new Request('https://fixture.test/functions/v1/nutrition-label', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Origin: origin,
      ...(auth ? { Authorization: 'Bearer user-fixture' } : {}),
    },
    body: JSON.stringify(body),
  })
type Options = {
  quota?: string
  providerStatus?: number
  output?: unknown
  finishReason?: string
  missingKey?: boolean
  providerThrows?: boolean
  google?: boolean
  usage?: { prompt_tokens: number; completion_tokens: number }
}
function setup(options: Options = {}) {
  const calls: { url: string; body: unknown; headers: Headers }[] = [],
    logs: unknown[] = []
  const env: Record<string, string> = {
    SUPABASE_URL: 'https://fixture.supabase.co',
    SUPABASE_ANON_KEY: 'public-fixture',
    SUPABASE_SERVICE_ROLE_KEY: 'eyJ.server-fixture',
    ...(!options.missingKey ? { OPENAI_API_KEY: 'server-only-fixture' } : {}),
  }
  const handler = createNutritionLabelHandler({
    env: (key) => env[key],
    log: (event) => logs.push(event),
    fetch: async (input, init) => {
      const url = String(input),
        body = init?.body ? JSON.parse(String(init.body)) : null
      calls.push({ url, body, headers: new Headers(init?.headers) })
      const json = (data: unknown, status = 200) =>
        new Response(JSON.stringify(data), {
          status,
          headers: { 'Content-Type': 'application/json' },
        })
      if (url.endsWith('/auth/v1/user'))
        return json({ id: owner, user_metadata: { provider: 'google' } })
      if (url.endsWith('/can_use_dietdiary')) return json(options.google !== false)
      if (url.endsWith('/reserve_label_scan')) return json({ status: options.quota ?? 'reserved' })
      if (url.endsWith('/finish_label_scan')) return json({ status: 'finished' })
      assert.equal(url, 'https://api.openai.com/v1/chat/completions')
      if (options.providerThrows) throw new Error('private SDK detail server-only-fixture')
      return json(
        {
          choices: [
            {
              finish_reason: options.finishReason ?? 'stop',
              message: { content: JSON.stringify(options.output ?? fixture) },
            },
          ],
          usage: options.usage ?? { prompt_tokens: 1200, completion_tokens: 700 },
        },
        options.providerStatus ?? 200,
      )
    },
  })
  return {
    handler,
    calls,
    logs,
    providerCalls: () => calls.filter((call) => call.url.startsWith('https://api.openai.com')),
  }
}

test('label preserves zeros, nullable values and a readable unit with unknown quantity', () => {
  const parsed = parseLabelDraft({ ...fixture, basisQuantity: null, proteinG: 0, fatG: null })
  assert.equal(parsed.proteinG, 0)
  assert.equal(parsed.fatG, null)
  assert.equal(parsed.basisUnit, 'ml')
  assert.equal(parsed.basisQuantity, null)
  assert.equal(parsed.needsReview, true)
})
test('label kJ conversion preserves precision and never overwrites printed kcal', () => {
  assert.equal(labelKcal({ ...fixture, kcal: null, energyKj: 418.4 }), 418.4 / 4.184)
  assert.equal(labelKcal({ ...fixture, energyKj: 900 }), 64)
  assert.equal(labelKcal({ ...fixture, kcal: null }), null)
})
test('label validator rejects malformed data, negatives, strings and invented fields', () => {
  for (const value of [
    null,
    [],
    { ...fixture, fatG: -1 },
    { ...fixture, proteinG: '3' },
    { ...fixture, basisQuantity: 0 },
    { ...fixture, basisUnit: 'kg' },
    { ...fixture, url: 'invented' },
    { ...fixture, issues: ['x'.repeat(241)] },
    { ...fixture, needsReview: 0 },
  ])
    assert.throws(() => parseLabelDraft(value))
})
test('label spend calculation uses actual tokens with a separate conservative gate', () => {
  assert.ok(labelCostVnd(3351, 227) < 40)
  const bound = labelInputBound(4032, 3024)
  assert.ok(labelCostVnd(bound, LABEL_MAX_OUTPUT) <= 300)
  assert.throws(() => labelInputBound(12000, 9000))
  assert.throws(() => labelCostVnd(-1, 10))
})
test('label image gate validates actual headers, dimensions and refuses remote URLs or type spoofing', () => {
  assert.ok(inspectLabelDataUrl(png()).inputBound > 0)
  for (const value of [
    'https://fixture.test/image.png',
    png().replace('image/png', 'image/jpeg'),
    png(0, 10),
    png(12000, 9000),
    'data:image/svg+xml;base64,PHN2Zy8+',
  ])
    assert.throws(() => inspectLabelDataUrl(value))
})
test('label preflight allows existing app origins but no arbitrary website', async () => {
  const { handler, calls } = setup()
  const result = await handler(
    new Request('https://fixture.test', {
      method: 'OPTIONS',
      headers: { Origin: 'https://localhost' },
    }),
  )
  assert.equal(result.status, 204)
  assert.equal(result.headers.get('Access-Control-Allow-Origin'), 'https://localhost')
  assert.equal(calls.length, 0)
  assert.equal((await handler(request(undefined, true, 'https://evil.test'))).status, 403)
})
test('label requires a verified user and database Google check, ignoring metadata', async () => {
  const missing = setup()
  assert.equal((await missing.handler(request(undefined, false))).status, 401)
  assert.equal(missing.calls.length, 0)
  const nonGoogle = setup({ google: false })
  assert.equal((await nonGoogle.handler(request())).status, 403)
  assert.equal(nonGoogle.providerCalls().length, 0)
})
test('label configuration and image validation fail before paid calls or quota consumption', async () => {
  const missing = setup({ missingKey: true })
  assert.equal((await missing.handler(request())).status, 503)
  assert.equal(
    missing.calls.some((call) => call.url.endsWith('/reserve_label_scan')),
    false,
  )
  const invalid = setup()
  assert.equal(
    (await invalid.handler(request({ requestId, image: 'https://evil.test/a.png' }))).status,
    400,
  )
  assert.equal(invalid.providerCalls().length, 0)
})
for (const [quota, status] of [
  ['duplicate', 409],
  ['day_limit', 429],
  ['month_limit', 429],
  ['disabled', 503],
] as const)
  test(`label ${quota} never calls Luna`, async () => {
    const app = setup({ quota })
    assert.equal((await app.handler(request())).status, status)
    assert.equal(app.providerCalls().length, 0)
  })
test('label success pins tested model/detail/reasoning, reserves first, returns draft without writing food', async () => {
  const app = setup(),
    result = await app.handler(request())
  assert.equal(result.status, 200)
  assert.deepEqual(await result.json(), fixture)
  const provider = app.providerCalls()[0],
    body = provider.body as Record<string, unknown>
  assert.equal(body.model, LABEL_MODEL)
  assert.equal(body.reasoning_effort, 'medium')
  assert.equal(body.store, false)
  assert.equal(body.max_completion_tokens, 4096)
  assert.match(JSON.stringify(body.messages), /"detail":"original"/)
  assert.ok(
    app.calls.findIndex((call) => call.url.endsWith('/reserve_label_scan')) <
      app.calls.indexOf(provider),
  )
  assert.equal(
    app.calls.some((call) => /\/foods|\/storage|add_library_entries/.test(call.url)),
    false,
  )
  const reserve = app.calls.find((call) => call.url.endsWith('/reserve_label_scan'))!
    .body as Record<string, unknown>
  assert.equal(reserve.p_user_id, owner)
  assert.equal(JSON.stringify(app.logs).includes('server-only-fixture'), false)
})
for (const options of [
  { providerStatus: 429 },
  { providerThrows: true },
  { output: { nonsense: 1 } },
  { finishReason: 'length' },
])
  test(`label provider error preserves reservation and never retries: ${JSON.stringify(options)}`, async () => {
    const app = setup(options),
      result = await app.handler(request())
    assert.ok(result.status >= 400)
    assert.equal(app.providerCalls().length, 1)
    assert.equal(app.calls.filter((call) => call.url.endsWith('/finish_label_scan')).length, 1)
    assert.equal((await result.text()).includes('private SDK'), false)
  })
test('label input/output usage beyond estimate pauses accounting and refuses a misleading success', async () => {
  const app = setup({ usage: { prompt_tokens: 90000, completion_tokens: 700 } })
  assert.equal((await app.handler(request())).status, 503)
  const finish = app.calls.find((call) => call.url.endsWith('/finish_label_scan'))!.body as Record<
    string,
    unknown
  >
  assert.equal(finish.p_status, 'usage_exceeded')
})

import assert from 'node:assert/strict'
test('end-to-end mock: Gemini → gợi ý bí đao → chọn bí đỏ không gọi AI → đúng macro/ID/version', async () => {
  const snack = {
    ...food,
    name: 'Oishi Bí đỏ màu cam',
    description: '',
    basisQuantity: 30,
    nutrition: { kcal: 147, protein: 2, carbs: 19, fat: 7 },
  }
  const responseDraft = {
    ...modelDraft(),
    items: [{ ...item({ name: 'Oishi bí đao', quantity: 68, preparation: '' }), id: null }],
  }
  const h = harness({ library: [snack], responseDraft })
  const first = await (
    await h.handler(h.request({ text: '1 gói Oishi bí đao 68g', debug: true }))
  ).json()
  assert.equal(first.items[0].resolution.status, 'choice')
  assert.equal(first.items[0].nutrition, null)
  assert.equal(first.items[0].resolution.candidates[0].foodId, snack.id)
  const resolvedResponse = await h.handler(
    h.request({
      requestId: userId,
      action: 'resolve',
      text: 'Chọn món từ thư viện',
      previous: first,
      selections: [{ itemId, foodId: snack.id }],
      debug: true,
    }),
  )
  assert.equal(resolvedResponse.status, 200)
  const resolved = await resolvedResponse.json()
  assert.equal(resolved.items[0].id, itemId)
  assert.equal(resolved.items[0].source, 'library')
  assert.equal(resolved.items[0].foodVersion, snack.version)
  assert.equal(resolved.items[0].resolution.status, 'matched')
  assert.ok(Math.abs(draftTotals(resolved).total.kcal - 333.2) < 1e-9)
  assert.equal(h.calls.filter((call) => call.url.includes('googleapis')).length, 1)
  assert.equal(resolved.debug.timings.geminiMs, 0)
  assert.equal(resolved.debug.model, 'none')
  assert.equal(first.debug.aiDraft.items[0].name, 'Oishi bí đao')
  const providerBody = JSON.parse(
    String(h.calls.find((call) => call.url.includes('googleapis'))!.init?.body),
  )
  assert.equal(providerBody.input.includes(snack.id), false)
})
test('resolver không coi món thêm nguyên liệu là món đơn giản; nhiều biến thể phải chọn', () => {
  const related = resolveLibrary(draft(), [{ ...food, name: 'Cơm trắng với thịt heo' }], null)
  assert.equal(related.items[0].resolution?.status, 'choice')
  assert.equal(related.items[0].foodId, null)
  const options = [
    { ...food, name: 'Oishi Bí đỏ màu cam', description: '' },
    { ...food, id: requestId, name: 'Oishi Bí đỏ màu xanh', description: '' },
  ]
  const vague = resolveLibrary(
    draft([item({ name: 'Oishi bí đỏ', preparation: '' })]),
    options,
    null,
  )
  assert.equal(vague.items[0].resolution?.candidates.length, 2)
  assert.equal(vague.items[0].foodId, null)
  const clear = resolveLibrary(
    draft([item({ name: 'Bí đỏ Oishi màu cam', preparation: '' })]),
    options,
    null,
  )
  assert.equal(clear.items[0].foodId, foodId)
})
test('chọn nguồn ngoài tài khoản/dòng lạ bị chặn; chọn thư viện không cần Gemini key', async () => {
  const h = harness({ missingKey: true })
  const selected = {
    requestId,
    action: 'resolve',
    text: 'Chọn món',
    previous: draft(),
    selections: [{ itemId, foodId }],
  }
  assert.equal((await h.handler(h.request(selected))).status, 200)
  assert.equal(
    h.calls.some((call) => call.url.includes('googleapis')),
    false,
  )
  assert.equal(
    (await h.handler(h.request({ ...selected, selections: [{ itemId, foodId: userId }] }))).status,
    403,
  )
  assert.equal(
    (await h.handler(h.request({ ...selected, selections: [{ itemId: userId, foodId }] }))).status,
    400,
  )
  assert.equal((await h.handler(h.request(selected, false))).status, 401)
  const second = await h.handler(
    new Request('https://fixture/functions/v1/food-draft', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer second-token' },
      body: JSON.stringify({ ...selected, date: '2026-10-14', today: '2026-10-14' }),
    }),
  )
  assert.equal(second.status, 403)
})
test('sửa lượng qua AI giữ nguồn/ID; candidate history không gửi Gemini và không ghi DB', async () => {
  const selected = resolveLibrary(draft(), [food], null)
  const h = harness({ responseDraft: { ...draft(), items: [item({ quantity: 100 })] } })
  const result = await (
    await h.handler(h.request({ text: 'Cơm còn 100g', previous: selected }))
  ).json()
  assert.equal(result.items[0].id, itemId)
  assert.equal(result.items[0].foodId, food.id)
  assert.equal(result.items[0].quantity, 100)
  assert.equal(draftTotals(result).total.kcal, 120)
  const sent = JSON.parse(
    JSON.parse(String(h.calls.find((call) => call.url.includes('googleapis'))!.init?.body)).input,
  )
  assert.equal(sent.previous.items[0].resolution, undefined)
  assert.equal(sent.previous.items[0].nutrition, undefined)
  assert.equal(sent.previous.items[0].foodId, undefined)
  assert.equal(
    h.calls.some((call) => call.url.includes('diary_entries')),
    false,
  )
})

test('ý định sửa/thêm/hỏi được kiểm tra bằng ID, không chỉ trông chờ prompt tránh dòng trùng', () => {
  const existing = draft()
  const oldItem = existing.items[0]
  assert.throws(
    () =>
      parseFoodDraft(
        {
          ...existing,
          intent: 'update',
          items: [{ ...oldItem, id: null, quantity: 30 }],
        },
        () => requestId,
        [itemId],
      ),
    /dòng mới/,
  )
  assert.throws(
    () =>
      parseFoodDraft(
        {
          ...existing,
          intent: 'append',
          items: [{ ...oldItem, id: null }],
        },
        () => requestId,
        [itemId],
      ),
    /bỏ dòng cũ/,
  )
  const corrected = parseFoodDraft(
    {
      ...existing,
      intent: 'update',
      items: [{ ...oldItem, quantity: 30 }],
    },
    () => requestId,
    [itemId],
  )
  assert.equal(corrected.items.length, 1)
  assert.equal(corrected.items[0].id, itemId)
  const removed = parseFoodDraft({ ...existing, intent: 'update', items: [] }, () => requestId, [
    itemId,
  ])
  assert.equal(removed.items.length, 0)
  assert.throws(
    () => parseFoodDraft({ ...existing, intent: undefined }, () => requestId, [itemId]),
    /thiếu ý định/,
  )
})
test('raw/cooked ID đã chọn chỉ được giữ nếu tên vẫn phù hợp, đổi món phải đối chiếu lại', () => {
  const chicken = { ...food, name: 'Phi lê đùi tỏi không da sống', description: 'sống' }
  const initial = resolveLibrary(
    draft([item({ name: 'đùi tỏi gà phi lê không da', preparation: 'sống' })]),
    [chicken],
    null,
  )
  const corrected = resolveLibrary(
    draft([item({ name: 'phi lê đùi tỏi không da', quantity: 30, preparation: 'sống' })]),
    [chicken],
    initial,
  )
  assert.equal(corrected.items[0].foodId, chicken.id)
  const replaced = resolveLibrary(
    draft([item({ name: 'phở bò', preparation: 'chín' })]),
    [chicken],
    initial,
  )
  assert.notEqual(replaced.items[0].foodId, chicken.id)
})

test('chế biến AI tự đoán không chặn nguồn thư viện hoặc giả làm chế biến người dùng đã nêu', () => {
  const raw = { ...food, name: 'Phi lê đùi tỏi không da sống', description: 'sống' }
  const result = resolveLibrary(
    draft([
      item({
        name: 'đùi tỏi gà phi lê không da',
        preparation: 'chiên',
        preparationOrigin: 'inferred',
        quantityOrigin: 'specified',
        assumptions: ['Giả định chiên nhiều dầu'],
      }),
    ]),
    [raw],
    null,
  )
  assert.equal(result.items[0].resolution?.status, 'matched')
  assert.equal(result.items[0].preparation, '')
  assert.deepEqual(result.items[0].assumptions, [])
  const explicit = resolveLibrary(
    draft([
      item({
        name: 'đùi tỏi gà phi lê không da',
        preparation: 'chiên',
        preparationOrigin: 'specified',
      }),
    ]),
    [raw],
    null,
  )
  assert.equal(explicit.items[0].resolution?.status, 'conflict')
})
import test from 'node:test'
import type { SupabaseClient } from '@supabase/supabase-js'
import {
  createFoodDraftApi,
  FoodDraftApiError,
  retryWaitLabel,
} from '../src/data/supabase/food-draft.ts'
import { createFoodDraftHandler } from '../supabase/functions/_shared/food-draft-handler.ts'
import {
  draftTotals,
  parseFoodDraft,
  resolveLibrary,
  type FoodDraft,
  type FoodDraftItem,
  type LibraryDraftFood,
} from '../supabase/functions/_shared/food-draft.ts'
const userId = '10000000-0000-4000-8000-000000000001'
const itemId = '10000000-0000-4000-8000-000000000002'
const requestId = '10000000-0000-4000-8000-000000000003'
const foodId = '10000000-0000-4000-8000-000000000004'
function item(patch: Partial<FoodDraftItem> = {}): FoodDraftItem {
  return {
    id: itemId,
    name: 'Cơm trắng',
    quantity: 150,
    unit: 'g',
    portionLabel: 'nửa bát',
    preparation: 'chín',
    preparationOrigin: 'specified',
    quantityOrigin: 'estimated',
    basisQuantity: 100,
    basisUnit: 'g',
    nutrition: { kcal: 200, protein: 10, carbs: 20, fat: 8 },
    assumptions: ['Khẩu phần đại diện, fixture thử'],
    source: 'ai-estimate',
    foodId: null,
    foodVersion: null,
    ...patch,
  }
}
function draft(items = [item()]): FoodDraft {
  return { version: 1, intent: 'append', date: '2026-10-14', items, questions: [], message: '' }
}
function modelDraft() {
  return { ...draft(), items: [{ ...item(), id: null }] }
}
const food: LibraryDraftFood = {
  id: foodId,
  name: 'Cơm trắng',
  description: 'chín',
  version: 4,
  basisQuantity: 100,
  basisUnit: 'g',
  servingLabel: '',
  nutrition: { kcal: 120, protein: 3, carbs: 26, fat: 1 },
}
test('khẩu phần đại diện scale bằng code, giữ kcal riêng và không làm tròn giữa chừng', () => {
  const total = draftTotals(draft([item({ quantity: 150.25 })])).total
  assert.equal(total.kcal, 300.5)
  assert.ok(Math.abs(total.protein - 15.025) < 1e-10)
  assert.ok(Math.abs(total.fat - 12.02) < 1e-10)
})
test('dòng thiếu không giả thành 0 hoặc tự đổi g/ml', () => {
  const result = draftTotals(
    draft([item({ unit: 'ml' }), item({ id: requestId, nutrition: null })]),
  )
  assert.equal(result.missing, 2)
})
test('server dùng đúng thư viện và phiên bản, bỏ số macro AI khi khớp', () => {
  const result = resolveLibrary(draft(), [food], null)
  assert.equal(result.items[0].source, 'library')
  assert.equal(result.items[0].foodVersion, 4)
  assert.equal(draftTotals(result).total.kcal, 180)
})
test('tên chuẩn hóa cách nấu vẫn khớp thư viện, không dùng nhầm sống/chín', () => {
  const chicken = { ...food, name: 'Ức gà sống', description: 'sống' }
  const matched = resolveLibrary(
    draft([item({ name: 'Ức gà', preparation: 'sống' })]),
    [chicken],
    null,
  )
  assert.equal(matched.items[0].foodId, foodId)
  const conflict = resolveLibrary(
    draft([item({ name: 'Ức gà', preparation: 'luộc' })]),
    [chicken],
    null,
  )
  assert.equal(conflict.items[0].nutrition, null)
})
test('nhiều ứng viên không tự thay bằng macro AI', () => {
  const result = resolveLibrary(draft(), [food, { ...food, id: requestId }], null)
  assert.equal(result.items[0].nutrition, null)
})
test('reject macro âm, ngày sai, ID lạ/trùng từ model', () => {
  assert.throws(() =>
    parseFoodDraft(draft([item({ nutrition: { kcal: -1, protein: 1, carbs: 1, fat: 1 } })])),
  )
  assert.throws(() => parseFoodDraft({ ...draft(), date: '2026-02-30' }))
  assert.throws(() => parseFoodDraft(draft([item(), item()])))
  assert.throws(() => parseFoodDraft(draft(), () => itemId, []))
})
test('vòng sửa giữ ID đã có; mới thì server gán ID', () => {
  assert.equal(parseFoodDraft(draft(), () => requestId, [itemId]).items[0].id, itemId)
  assert.equal(parseFoodDraft(modelDraft(), () => itemId).items[0].id, itemId)
})

function harness(
  options: {
    google?: boolean
    geminiStatus?: number
    badModel?: boolean
    missingKey?: boolean
    providerTimeout?: boolean
    stageMs?: { auth: number; library: number; gemini: number }
    providerGate?: Promise<void>
    providerStarted?: () => void
    responseDraft?: unknown
    library?: LibraryDraftFood[]
  } = {},
) {
  const calls: { url: string; init?: RequestInit }[] = []
  const events: { code: string; stage: string; status: number; providerStatus?: number }[] = []
  const env: Record<string, string> = {
    SUPABASE_URL: 'https://fixture.supabase.co',
    SUPABASE_ANON_KEY: 'fixture-public-key',
    GEMINI_API_KEY: 'fixture-provider-key',
  }
  if (options.missingKey) delete env.GEMINI_API_KEY
  let time = 10000000
  const handler = createFoodDraftHandler({
    env: (key) => env[key],
    now: () => time,
    makeId: () => itemId,
    log: (event) => events.push(event),
    fetch: (async (input, init) => {
      const url = String(input)
      time += url.includes('googleapis')
        ? (options.stageMs?.gemini ?? 0)
        : url.includes('/foods?')
          ? (options.stageMs?.library ?? 0)
          : (options.stageMs?.auth ?? 0)
      calls.push({ url, init })
      if (url.endsWith('/auth/v1/user'))
        return Response.json({
          id:
            new Headers(init?.headers).get('Authorization') === 'Bearer second-token'
              ? requestId
              : userId,
          email: 'fixture@example.test',
          user_metadata: { provider: 'google' },
        })
      if (url.includes('can_use_dietdiary')) return Response.json(options.google ?? true)
      if (url.includes('/foods?') && options.library)
        return Response.json(
          options.library.map((food) => ({
            id: food.id,
            name: food.name,
            description: food.description,
            version: food.version,
            basis_quantity: food.basisQuantity,
            basis_unit: food.basisUnit,
            serving_label: food.servingLabel,
            kcal: food.nutrition.kcal,
            protein_g: food.nutrition.protein,
            carbs_g: food.nutrition.carbs,
            fat_g: food.nutrition.fat,
          })),
        )
      if (url.includes('/foods?'))
        return Response.json([
          {
            id:
              new URL(url).searchParams.get('user_id') === 'eq.' + requestId
                ? '10000000-0000-4000-8000-000000000005'
                : food.id,
            name: food.name,
            description: food.description,
            version: food.version,
            basis_quantity: food.basisQuantity,
            basis_unit: food.basisUnit,
            serving_label: '',
            kcal: new URL(url).searchParams.get('user_id') === 'eq.' + requestId ? 240 : 120,
            protein_g: 3,
            carbs_g: 26,
            fat_g: 1,
          },
        ])
      options.providerStarted?.()
      if (options.providerGate) await options.providerGate
      if (options.providerTimeout) throw new DOMException('fixture timeout', 'TimeoutError')
      return Response.json(
        {
          status: 'completed',
          steps: [
            {
              type: 'model_output',
              content: [
                {
                  type: 'text',
                  text: options.badModel
                    ? '{}'
                    : JSON.stringify(options.responseDraft ?? modelDraft()),
                },
              ],
            },
          ],
        },
        { status: options.geminiStatus ?? 200 },
      )
    }) as typeof fetch,
  })
  const request = (patch = {}, auth = true) =>
    new Request('https://fixture/functions/v1/food-draft', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(auth ? { Authorization: 'Bearer fixture-token' } : {}),
      },
      body: JSON.stringify({
        requestId,
        text: 'nửa bát cơm',
        date: '2026-10-14',
        today: '2026-10-14',
        previous: null,
        ...patch,
      }),
    })
  return {
    handler,
    calls,
    events,
    request,
    advance: (milliseconds = 6000) => {
      time += milliseconds
    },
  }
}
test('không JWT hoặc Google identity thì không gọi provider, metadata không cấp quyền', async () => {
  const noAuth = harness()
  assert.equal((await noAuth.handler(noAuth.request({}, false))).status, 401)
  assert.equal(noAuth.calls.length, 0)
  const denied = harness({ google: false })
  assert.equal((await denied.handler(denied.request())).status, 403)
  assert.equal(
    denied.calls.some((call) => call.url.includes('googleapis')),
    false,
  )
})
test('key thiếu thì fail closed', async () => {
  const missing = harness({ missingKey: true })
  assert.equal((await missing.handler(missing.request())).status, 503)
  assert.equal(
    missing.calls.some((call) => call.url.includes('googleapis')),
    false,
  )
})
test('hai tài khoản Google cùng dùng được, cache và truy vấn thư viện riêng dù cùng request ID', async () => {
  const h = harness()
  const first = parseFoodDraft(await (await h.handler(h.request())).json())
  const secondRequest = h.request()
  secondRequest.headers.set('Authorization', 'Bearer second-token')
  const secondResponse = await h.handler(secondRequest)
  assert.equal(secondResponse.status, 200)
  const second = parseFoodDraft(await secondResponse.json())
  assert.equal(first.items[0].foodId, foodId)
  assert.equal(second.items[0].foodId, '10000000-0000-4000-8000-000000000005')
  assert.equal(draftTotals(first).total.kcal, 180)
  assert.equal(draftTotals(second).total.kcal, 360)
  assert.equal(h.calls.filter((call) => call.url.includes('googleapis')).length, 2)
  const queries = h.calls.filter((call) => call.url.includes('/foods?'))
  assert.equal(new URL(queries[0].url).searchParams.get('user_id'), 'eq.' + userId)
  assert.equal(new URL(queries[1].url).searchParams.get('user_id'), 'eq.' + requestId)
})
test('một lượt chỉ gọi provider một lần, không gửi identity/thư viện, không ghi database', async () => {
  const h = harness()
  const response = await h.handler(h.request())
  assert.equal(response.status, 200)
  const responseBody = await response.json()
  assert.equal(responseBody.debug, undefined)
  const result = parseFoodDraft(responseBody)
  assert.equal(result.items[0].foodId, foodId)
  const providerCalls = h.calls.filter((call) => call.url.includes('googleapis'))
  assert.equal(providerCalls.length, 1)
  const sent = JSON.parse(String(providerCalls[0].init?.body))
  assert.equal(sent.store, false)
  assert.equal(sent.tools, undefined)
  assert.equal(String(sent.input).includes('fixture@example.test'), false)
  assert.equal(String(sent.input).includes(foodId), false)
  assert.equal(
    h.calls.some((call) => call.init?.method === 'PATCH' || call.init?.method === 'DELETE'),
    false,
  )
  assert.equal(
    h.calls.filter((call) => call.url.includes('/rest/') && call.init?.method === 'POST').length,
    1,
  )
})
test('debug trả số AI trước resolver và số thư viện cuối, không gửi cờ debug cho Gemini', async () => {
  const h = harness()
  const response = await h.handler(h.request({ debug: true }))
  assert.equal(response.status, 200)
  const result = await response.json()
  assert.equal(result.debug.model, 'gemini-3.8-flash')
  assert.equal(draftTotals(result.debug.aiDraft).total.kcal, 300)
  assert.equal(draftTotals(parseFoodDraft(result)).total.kcal, 180)
  assert.equal(result.debug.aiDraft.items[0].source, 'ai-estimate')
  assert.equal(result.items[0].source, 'library')
  const provider = h.calls.find((call) => call.url.includes('googleapis'))!
  assert.equal(JSON.parse(JSON.parse(String(provider.init?.body)).input).debug, undefined)
})
test('debug giữ text AI sai schema cho người gọi, cloud log không ghi input/response/key', async () => {
  const h = harness({ badModel: true })
  const response = await h.handler(h.request({ debug: true }))
  assert.equal(response.status, 502)
  const payload = await response.json()
  assert.equal(payload.code, 'AI_RESPONSE_INVALID')
  assert.equal(payload.debug.responseText, '{}')
  assert.equal(payload.debug.aiDraft, null)
  assert.deepEqual(Object.keys(h.events[0]).sort(), ['code', 'stage', 'status'])
  assert.equal(JSON.stringify(h.events).includes('nửa bát cơm'), false)
})
test('debug phải là boolean; request không hợp lệ không gọi Gemini', async () => {
  const h = harness()
  assert.equal((await h.handler(h.request({ debug: 'true' }))).status, 400)
  assert.equal(
    h.calls.some((call) => call.url.includes('googleapis')),
    false,
  )
})

test('trace phân biệt thời gian auth/thư viện/Gemini, cả lượt timeout', async () => {
  const options = { stageMs: { auth: 10, library: 30, gemini: 50000 } }
  const success = await harness(options).handler(harness().request({ debug: true }))
  const result = await success.json()
  assert.deepEqual(result.debug.timings, {
    authMs: 20,
    libraryMs: 30,
    geminiMs: 50000,
    totalMs: 50050,
  })
  const timeout = harness({ ...options, providerTimeout: true })
  const error = await (await timeout.handler(timeout.request({ debug: true }))).json()
  assert.equal(error.code, 'AI_PROVIDER_TIMEOUT')
  assert.equal(error.debug.timings.geminiMs, 50000)
  assert.equal(error.debug.responseText, null)
})
test('retry cùng ID/nội dung trả cache; ID với nội dung khác bị từ chối', async () => {
  const h = harness()
  await h.handler(h.request())
  assert.equal((await h.handler(h.request())).status, 200)
  assert.equal(h.calls.filter((call) => call.url.includes('googleapis')).length, 1)
  assert.equal((await h.handler(h.request({ text: 'phở' }))).status, 409)
})
test('quota/lỗi provider không fallback hoặc retry tự động', async () => {
  const h = harness({ geminiStatus: 429 })
  const result = await h.handler(h.request())
  assert.equal(result.status, 429)
  const payload = await result.json()
  assert.match(payload.error, /không chuyển trả phí/)
  assert.equal(payload.code, 'AI_PROVIDER_QUOTA')
  assert.equal(payload.retryAfterSeconds, 60)
  assert.equal(h.calls.filter((call) => call.url.includes('googleapis')).length, 1)
})
test('dữ liệu model sai bị từ chối, chặn request quá nhanh và bản nháp tham chiếu ID ngoài thư viện', async () => {
  const h = harness({ badModel: true })
  assert.equal((await h.handler(h.request())).status, 502)
  const fast = await h.handler(h.request({ requestId: foodId }))
  assert.equal(fast.status, 429)
  assert.equal(fast.headers.get('Retry-After'), '5')
  assert.equal((await fast.json()).code, 'AI_RETRY_WAIT')
  h.advance()
  const foreign = draft([item({ foodId: requestId, source: 'library', foodVersion: 1 })])
  assert.equal((await h.handler(h.request({ requestId: foodId, previous: foreign }))).status, 409)
  assert.equal(h.calls.filter((call) => call.url.includes('googleapis')).length, 1)
})
test('request đang chạy báo riêng, không giả là hết quota và không gửi thêm Gemini', async () => {
  let release!: () => void
  let started!: () => void
  const gate = new Promise<void>((resolve) => {
    release = resolve
  })
  const reached = new Promise<void>((resolve) => {
    started = resolve
  })
  const h = harness({ providerGate: gate, providerStarted: started })
  const first = h.handler(h.request())
  await reached
  const second = await h.handler(h.request({ requestId: foodId }))
  assert.equal(second.status, 429)
  assert.equal((await second.json()).code, 'AI_REQUEST_RUNNING')
  assert.equal(h.calls.filter((call) => call.url.includes('googleapis')).length, 1)
  release()
  assert.equal((await first).status, 200)
})
test('hết 30 request/ngày có mã riêng và ngày mới tiếp tục dùng được', async () => {
  const h = harness()
  for (let index = 0; index < 30; index++) {
    h.advance()
    assert.equal(
      (
        await h.handler(
          h.request({ requestId: '20000000-0000-4000-8000-' + String(index).padStart(12, '0') }),
        )
      ).status,
      200,
    )
  }
  h.advance()
  const limited = await h.handler(h.request({ requestId }))
  assert.equal(limited.status, 429)
  assert.equal((await limited.json()).code, 'AI_DAILY_LIMIT')
  h.advance(86400000)
  assert.equal((await h.handler(h.request({ requestId }))).status, 200)
})
test('timeout Gemini giải phóng trạng thái busy, log chỉ có mã/stage không có key/câu nhập', async () => {
  const h = harness({ providerTimeout: true })
  const response = await h.handler(h.request())
  assert.equal(response.status, 504)
  assert.equal((await response.json()).code, 'AI_PROVIDER_TIMEOUT')
  h.advance()
  assert.equal((await h.handler(h.request({ requestId: foodId }))).status, 504)
  assert.equal(h.events[0].stage, 'gemini')
  const logs = JSON.stringify(h.events)
  assert.equal(logs.includes('fixture-provider-key'), false)
  assert.equal(logs.includes('nửa bát cơm'), false)
})
test('client giữ mã và thời gian chờ backend để UI hiển thị countdown', async () => {
  const client = {
    functions: {
      invoke: async () => ({
        data: null,
        error: {
          context: Response.json({
            error: 'Chờ 5 giây',
            code: 'AI_RETRY_WAIT',
            retryAfterSeconds: 5,
          }),
        },
      }),
    },
  } as unknown as SupabaseClient
  await assert.rejects(
    createFoodDraftApi(client)({
      requestId,
      text: 'phở',
      date: '2026-10-14',
      today: '2026-10-14',
      previous: null,
    }),
    (error: unknown) =>
      error instanceof FoodDraftApiError &&
      error.code === 'AI_RETRY_WAIT' &&
      error.retryAfterSeconds === 5,
  )
  assert.equal(retryWaitLabel(5), '5 giây')
  assert.equal(retryWaitLabel(60), '1 phút')
  assert.equal(retryWaitLabel(3600), '1 giờ')
})

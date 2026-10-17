import {
  draftNutrition,
  foodDraftPrompt,
  foodDraftSchema,
  parseDraftRequest,
  parseFoodDraft,
  resolveLibrary,
  uuidPattern,
  type LibraryDraftFood,
  type FoodDraftDebug,
} from './food-draft.ts'

type Dependencies = {
  env: (key: string) => string | undefined
  fetch?: typeof fetch
  now?: () => number
  makeId?: () => string
  log?: (event: { code: string; stage: string; status: number; providerStatus?: number }) => void
}
export function createFoodDraftHandler(deps: Dependencies) {
  const send = deps.fetch ?? fetch
  const now = deps.now ?? Date.now
  const log =
    deps.log ?? ((event) => console.warn(JSON.stringify({ feature: 'food-draft', ...event })))
  const usage = new Map<string, { day: number; calls: number; last: number; busy: boolean }>()
  const cache = new Map<string, { body: string; response: string; until: number }>()
  return async (req: Request): Promise<Response> => {
    const startedAt = now()
    let authMs = 0
    let libraryMs = 0
    let geminiStartedAt: number | undefined
    let stage = 'request'
    let debug: FoodDraftDebug | undefined
    const updateTimings = () => {
      if (debug)
        debug.timings = {
          authMs,
          libraryMs,
          geminiMs: geminiStartedAt === undefined ? 0 : Math.max(0, now() - geminiStartedAt),
          totalMs: Math.max(0, now() - startedAt),
        }
    }
    const origin = req.headers.get('Origin')
    const origins = (
      deps.env('DIETDIARY_AI_ORIGINS') ??
      'http://127.0.0.1:5173,http://localhost:5173,http://192.168.1.11:5173,https://localhost'
    )
      .split(',')
      .map((v) => v.trim())
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      'Cache-Control': 'no-store',
      Vary: 'Origin',
      'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info',
      'Access-Control-Allow-Methods': 'POST, OPTIONS',
      'Access-Control-Expose-Headers': 'Retry-After',
      ...(origin && origins.includes(origin) ? { 'Access-Control-Allow-Origin': origin } : {}),
    }
    const reply = (
      status: number,
      message: string,
      code = 'AI_REQUEST_ERROR',
      retryAfterSeconds?: number,
      providerStatus?: number,
    ) => {
      updateTimings()
      log({ code, stage, status, ...(providerStatus ? { providerStatus } : {}) })
      return new Response(
        JSON.stringify({
          error: message,
          code,
          ...(debug ? { debug } : {}),
          ...(retryAfterSeconds ? { retryAfterSeconds } : {}),
        }),
        {
          status,
          headers: {
            ...headers,
            ...(retryAfterSeconds ? { 'Retry-After': String(retryAfterSeconds) } : {}),
          },
        },
      )
    }
    if (origin && !origins.includes(origin))
      return reply(403, 'Địa chỉ web này chưa được bật cho lượt thử AI.')
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers })
    if (req.method !== 'POST') return reply(405, 'Chỉ nhận POST.')
    const auth = req.headers.get('Authorization') ?? ''
    if (!/^Bearer [^\s]+$/i.test(auth)) return reply(401, 'Hãy đăng nhập Google trước khi thử AI.')
    if (!req.headers.get('Content-Type')?.includes('application/json'))
      return reply(415, 'Gửi dữ liệu JSON.')
    const url = deps.env('SUPABASE_URL')
    let key = deps.env('SUPABASE_ANON_KEY')
    try {
      key = JSON.parse(deps.env('SUPABASE_PUBLISHABLE_KEYS') ?? '{}').default || key
    } catch {
      /* use injected legacy public key */
    }
    if (!url || !key) return reply(503, 'Backend chưa có cấu hình Supabase.')
    const authHeaders = { apikey: key, Authorization: auth, 'Content-Type': 'application/json' }
    let userId: string
    let request: ReturnType<typeof parseDraftRequest>
    let body: string
    try {
      stage = 'auth'
      const userResponse = await send(url + '/auth/v1/user', {
        headers: authHeaders,
        signal: AbortSignal.timeout(10000),
      })
      if (!userResponse.ok) return reply(401, 'Phiên đăng nhập không hợp lệ. Hãy đăng nhập lại.')
      const user = await userResponse.json()
      userId = String(user.id)
      if (!uuidPattern.test(userId)) return reply(401, 'Phiên đăng nhập không hợp lệ.')
      // The database verifies auth.identities; never authorize from user_metadata.
      const access = await send(url + '/rest/v1/rpc/can_use_dietdiary', {
        method: 'POST',
        headers: authHeaders,
        body: '{}',
        signal: AbortSignal.timeout(10000),
      })
      if (!access.ok || (await access.json()) !== true)
        return reply(403, 'Chỉ tài khoản đăng nhập qua Google được dùng.')
      body = await req.text()
      if (new TextEncoder().encode(body).length > 40000)
        return reply(413, 'Bản nháp quá dài cho lượt thử.')
      request = parseDraftRequest(JSON.parse(body))
      authMs = Math.max(0, now() - startedAt)
    } catch {
      return reply(
        400,
        'Chưa đọc được bản nháp hoặc xác minh tài khoản. Dữ liệu của bạn vẫn được giữ.',
      )
    }
    const geminiKey = deps.env('GEMINI_API_KEY')
    const resolving = request.action === 'resolve'
    if (!geminiKey && !resolving)
      return reply(503, 'Chưa đặt GEMINI_API_KEY trong Supabase Secrets.')
    const model = deps.env('GEMINI_MODEL') ?? 'gemini-3.8-flash'
    if (!resolving && model !== 'gemini-3.8-flash')
      return reply(503, 'Model lượt thử chưa được kiểm tra Free tier; hãy dùng gemini-3.8-flash.')
    if (request.debug)
      debug = {
        version: 1,
        model: resolving ? 'none' : model,
        promptVersion: resolving ? 'library-resolver-v1/2026-10-15' : 'food-draft-v3/2026-10-15',
        responseText: null,
        aiDraft: null,
      }
    stage = 'limits'
    const time = now()
    for (const [id, value] of cache) if (value.until < time) cache.delete(id)
    const cacheKey = userId + ':' + request.requestId
    const cached = cache.get(cacheKey)
    if (cached)
      return cached.body === body
        ? new Response(cached.response, { headers })
        : reply(409, 'ID lượt thử đã dùng cho nội dung khác.')
    const day = Math.floor(time / 86400000)
    const state = usage.get(userId) ?? { day, calls: 0, last: -Infinity, busy: false }
    if (state.day !== day) {
      state.day = day
      state.calls = 0
    }
    if (!resolving && state.busy)
      return reply(
        429,
        'Một lượt phân tích trước vẫn đang chạy. Hãy chờ rồi thử lại.',
        'AI_REQUEST_RUNNING',
        5,
      )
    if (!resolving && time - state.last < 5000) {
      const wait = Math.max(1, Math.ceil((5000 - (time - state.last)) / 1000))
      return reply(
        429,
        'Bạn vừa gửi yêu cầu. Thử lại sau ' + wait + ' giây.',
        'AI_RETRY_WAIT',
        wait,
      )
    }
    if (!resolving && state.calls >= 30)
      return reply(
        429,
        'Bạn đã dùng 30 lượt AI trong ngày. Thử lại sau khi hạn mức ngày được đặt lại.',
        'AI_DAILY_LIMIT',
        Math.max(1, Math.ceil(((day + 1) * 86400000 - time) / 1000)),
      )
    if (!resolving) {
      state.busy = true
      state.last = time
      usage.set(userId, state)
    }
    try {
      stage = 'library'
      const libraryStartedAt = now()
      const params = new URLSearchParams({
        select:
          'id,name,description,version,basis_quantity,basis_unit,serving_label,kcal,protein_g,carbs_g,fat_g',
        user_id: 'eq.' + userId,
        archived: 'eq.false',
        limit: '501',
      })
      const libraryResponse = await send(url + '/rest/v1/foods?' + params, {
        headers: authHeaders,
        signal: AbortSignal.timeout(10000),
      })
      if (!libraryResponse.ok) return reply(502, 'Chưa đọc được thư viện của bạn; chưa gọi AI.')
      const rows: Record<string, unknown>[] = await libraryResponse.json()
      if (!Array.isArray(rows) || rows.length > 500)
        return reply(422, 'Lượt thử hiện hỗ trợ thư viện tối đa 500 món.')
      const foods: LibraryDraftFood[] = rows.map((row) => {
        const nutrition = draftNutrition({
          kcal: Number(row.kcal),
          protein: Number(row.protein_g),
          carbs: Number(row.carbs_g),
          fat: Number(row.fat_g),
        })
        if (
          !nutrition ||
          !uuidPattern.test(String(row.id)) ||
          !Number.isSafeInteger(Number(row.version)) ||
          Number(row.version) < 1 ||
          !(Number(row.basis_quantity) > 0) ||
          !['g', 'ml', 'serving'].includes(String(row.basis_unit))
        )
          throw new Error('Invalid library')
        return {
          id: String(row.id),
          name: String(row.name),
          description: String(row.description),
          version: Number(row.version),
          basisQuantity: Number(row.basis_quantity),
          basisUnit: row.basis_unit as LibraryDraftFood['basisUnit'],
          servingLabel: String(row.serving_label),
          nutrition,
        }
      })
      if (
        request.previous?.items.some(
          (item) => item.foodId && !foods.some((food) => food.id === item.foodId),
        )
      )
        return reply(
          409,
          'Món trong bản nháp không còn thuộc thư viện hiện tại. Phân tích lại câu gốc.',
        )
      // Only the current description/draft is sent, never the library, identities or diary history.
      libraryMs = Math.max(0, now() - libraryStartedAt)
      if (resolving) {
        stage = 'resolve'
        if (request.selections?.some((choice) => !foods.some((food) => food.id === choice.foodId)))
          return reply(
            403,
            'Món được chọn không thuộc thư viện đang dùng.',
            'AI_SELECTION_FORBIDDEN',
          )
        if (
          request.selections?.some(
            (choice) => !request.previous!.items.some((item) => item.id === choice.itemId),
          )
        )
          return reply(400, 'Dòng được chọn không thuộc bản nháp.', 'AI_SELECTION_INVALID')
        const resolved = resolveLibrary(
          request.previous!,
          foods,
          request.previous,
          request.selections,
        )
        updateTimings()
        return new Response(JSON.stringify({ ...resolved, ...(debug ? { debug } : {}) }), {
          headers,
        })
      }
      const input = {
        text: request.text,
        date: request.date,
        today: request.today,
        previous: request.previous
          ? {
              date: request.previous.date,
              items: request.previous.items.map(
                ({
                  id,
                  name,
                  quantity,
                  unit,
                  portionLabel,
                  preparation,
                  preparationOrigin,
                  quantityOrigin,
                  assumptions,
                  source,
                  basisQuantity,
                  basisUnit,
                  nutrition,
                }) => ({
                  id,
                  name,
                  quantity,
                  unit,
                  portionLabel,
                  preparation,
                  preparationOrigin,
                  quantityOrigin,
                  assumptions,
                  ...(source === 'ai-estimate' ? { basisQuantity, basisUnit, nutrition } : {}),
                }),
              ),
            }
          : null,
      }
      stage = 'gemini'
      geminiStartedAt = now()
      state.calls++
      const response = await send('https://generativelanguage.googleapis.com/v1beta/interactions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': geminiKey! },
        body: JSON.stringify({
          model,
          input: JSON.stringify(input),
          system_instruction: foodDraftPrompt,
          response_format: { type: 'text', mime_type: 'application/json', schema: foodDraftSchema },
          generation_config: { max_output_tokens: 6000, thinking_level: 'low' },
          store: false,
        }),
        signal: AbortSignal.timeout(75000),
      })
      if (!response.ok)
        return reply(
          response.status === 429 ? 429 : 502,
          response.status === 429
            ? 'Gemini hết hạn mức miễn phí. Bản nháp vẫn được giữ; không chuyển trả phí.'
            : 'Gemini chưa trả kết quả. Kiểm tra key/model và thử lại; không chuyển trả phí.',
          response.status === 429 ? 'AI_PROVIDER_QUOTA' : 'AI_PROVIDER_REJECTED',
          response.status === 429
            ? Math.min(86400, Math.max(1, Number(response.headers.get('Retry-After')) || 60))
            : undefined,
          response.status,
        )
      const output = await response.json()
      stage = 'validate'
      const parts = (output.steps ?? [])
        .filter((step: { type?: string }) => step.type === 'model_output')
        .flatMap((step: { content?: unknown[] }) => step.content ?? [])
        .filter(
          (part: { type?: string; text?: string }) =>
            part.type === 'text' && typeof part.text === 'string',
        )
      if (debug)
        debug.responseText = parts
          .map((part: { text: string }) => part.text)
          .join('\n')
          .slice(0, 35000)
      if (output.status !== 'completed')
        return reply(
          502,
          'Gemini chưa trả bản nháp hoàn chỉnh. Hãy giữ nội dung và thử lại.',
          'AI_RESPONSE_INCOMPLETE',
        )
      if (parts.length !== 1)
        return reply(502, 'Gemini chưa trả đúng cấu trúc bản nháp.', 'AI_RESPONSE_INVALID')
      const parsed = parseFoodDraft(
        JSON.parse(parts[0].text),
        deps.makeId ?? (() => crypto.randomUUID()),
        request.previous?.items.map((item) => item.id),
      )
      const draft = resolveLibrary(parsed, foods, request.previous)
      if (debug) debug.aiDraft = parsed
      updateTimings()
      const serialized = JSON.stringify({ ...draft, ...(debug ? { debug } : {}) })
      cache.set(cacheKey, { body, response: serialized, until: time + 300000 })
      return new Response(serialized, { headers })
    } catch (error) {
      const timeout = error instanceof Error && ['TimeoutError', 'AbortError'].includes(error.name)
      if (timeout)
        return reply(
          504,
          stage === 'gemini'
            ? 'Gemini chưa phản hồi trong 75 giây. Bản nháp vẫn được giữ; bạn có thể thử lại.'
            : 'Kết nối backend hết thời gian chờ. Bản nháp vẫn được giữ.',
          stage === 'gemini' ? 'AI_PROVIDER_TIMEOUT' : 'AI_BACKEND_TIMEOUT',
          5,
        )
      return reply(
        502,
        stage === 'validate'
          ? 'Kết quả AI chưa đúng cấu trúc. Bản nháp vẫn được giữ để sửa/thử lại.'
          : 'Chưa kết nối được dịch vụ AI hoặc thư viện. Bản nháp vẫn được giữ.',
        stage === 'validate' ? 'AI_RESPONSE_INVALID' : 'AI_CONNECTION_ERROR',
      )
    } finally {
      if (!resolving) state.busy = false
    }
  }
}

import {
  LABEL_MAX_IMAGE_BYTES,
  LABEL_MAX_OUTPUT,
  LABEL_MODEL,
  labelCostVnd,
  labelPrompt,
  labelSchema,
  parseLabelDraft,
} from './nutrition-label.ts'
import { inspectLabelDataUrl } from './label-image.ts'

type Deps = {
  env: (key: string) => string | undefined
  fetch?: typeof fetch
  log?: (event: { stage: string; status: number }) => void
}
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
const maxBody = Math.ceil(LABEL_MAX_IMAGE_BYTES / 3) * 4 + 2048
async function bodyText(req: Request): Promise<string> {
  if (Number(req.headers.get('content-length')) > maxBody || !req.body) throw new Error('body')
  const reader = req.body.getReader(),
    chunks: Uint8Array[] = []
  let length = 0
  try {
    while (true) {
      const { done, value } = await reader.read()
      if (done) break
      length += value.length
      if (length > maxBody) {
        await reader.cancel()
        throw new Error('body')
      }
      chunks.push(value)
    }
  } finally {
    reader.releaseLock()
  }
  const bytes = new Uint8Array(length)
  let offset = 0
  for (const chunk of chunks) {
    bytes.set(chunk, offset)
    offset += chunk.length
  }
  return new TextDecoder().decode(bytes)
}
function configuredKey(env: Deps['env'], legacy: string, modern: string): string | undefined {
  const key = env(legacy)
  if (key) return key
  try {
    return JSON.parse(env(modern) ?? '{}').default
  } catch {
    return undefined
  }
}

export function createNutritionLabelHandler(deps: Deps) {
  const send = deps.fetch ?? fetch
  return async (req: Request): Promise<Response> => {
    const origin = req.headers.get('Origin')
    const origins = (
      deps.env('DIETDIARY_AI_ORIGINS') ??
      'http://127.0.0.1:5173,http://localhost:5173,http://192.168.1.11:5173,https://localhost'
    )
      .split(',')
      .map((v) => v.trim())
    const headers = {
      'Content-Type': 'application/json',
      'Cache-Control': 'no-store',
      Vary: 'Origin',
      'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info',
      'Access-Control-Allow-Methods': 'POST, OPTIONS',
      ...(origin && origins.includes(origin) ? { 'Access-Control-Allow-Origin': origin } : {}),
    }
    let stage = 'request'
    const reply = (status: number, error: string, code = 'LABEL_ERROR') => {
      deps.log?.({ stage, status })
      return new Response(JSON.stringify({ error, code }), { status, headers })
    }
    if (origin && !origins.includes(origin))
      return reply(403, 'Địa chỉ ứng dụng chưa được phép đọc nhãn.')
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers })
    if (req.method !== 'POST') return reply(405, 'Chỉ nhận yêu cầu đọc nhãn bằng POST.')
    const auth = req.headers.get('Authorization') ?? ''
    if (!/^Bearer [^\s]+$/i.test(auth)) return reply(401, 'Đăng nhập Google trước khi đọc nhãn.')
    if (!req.headers.get('Content-Type')?.includes('application/json'))
      return reply(415, 'Định dạng yêu cầu không hợp lệ.')
    const url = deps.env('SUPABASE_URL'),
      publicKey = configuredKey(deps.env, 'SUPABASE_ANON_KEY', 'SUPABASE_PUBLISHABLE_KEYS')
    const adminKey = configuredKey(deps.env, 'SUPABASE_SERVICE_ROLE_KEY', 'SUPABASE_SECRET_KEYS')
    if (!url || !publicKey || !adminKey) return reply(503, 'Backend đọc nhãn chưa được cấu hình.')
    const userHeaders = {
      apikey: publicKey,
      Authorization: auth,
      'Content-Type': 'application/json',
    }
    let userId: string
    stage = 'auth'
    try {
      const userRes = await send(url + '/auth/v1/user', {
        headers: userHeaders,
        signal: AbortSignal.timeout(10000),
      })
      if (!userRes.ok) return reply(401, 'Phiên đăng nhập hết hạn. Hãy đăng nhập lại.')
      const user = await userRes.json()
      if (!uuid.test(user.id)) return reply(401, 'Phiên đăng nhập không hợp lệ.')
      userId = user.id
      const access = await send(url + '/rest/v1/rpc/can_use_dietdiary', {
        method: 'POST',
        headers: userHeaders,
        body: '{}',
        signal: AbortSignal.timeout(10000),
      })
      if (!access.ok || (await access.json()) !== true)
        return reply(403, 'Chỉ tài khoản đăng nhập qua Google được dùng.')
    } catch {
      return reply(503, 'Chưa xác minh được tài khoản. Ảnh vẫn được giữ.')
    }
    stage = 'image'
    let requestId: string, image: ReturnType<typeof inspectLabelDataUrl>
    try {
      const input = JSON.parse(await bodyText(req))
      if (
        !input ||
        Object.keys(input).some((key) => !['requestId', 'image'].includes(key)) ||
        typeof input.requestId !== 'string' ||
        !uuid.test(input.requestId)
      )
        throw new Error('Yêu cầu đọc nhãn không hợp lệ.')
      requestId = input.requestId
      image = inspectLabelDataUrl(input.image)
    } catch (error) {
      return reply(
        400,
        error instanceof Error && error.message !== 'body' && error.message.length < 200
          ? error.message
          : 'Ảnh không hợp lệ hoặc quá lớn.',
      )
    }
    const apiKey = deps.env('OPENAI_API_KEY')
    if (!apiKey)
      return reply(503, 'Chưa cấu hình khóa Luna ở Supabase Secrets.', 'LABEL_NOT_CONFIGURED')
    const adminHeaders: Record<string, string> = {
      apikey: adminKey,
      'Content-Type': 'application/json',
    }
    if (adminKey.startsWith('eyJ')) adminHeaders.Authorization = 'Bearer ' + adminKey
    const reservedVnd = labelCostVnd(image.inputBound, LABEL_MAX_OUTPUT)
    stage = 'quota'
    try {
      const response = await send(url + '/rest/v1/rpc/reserve_label_scan', {
        method: 'POST',
        headers: adminHeaders,
        body: JSON.stringify({
          p_user_id: userId,
          p_request_id: requestId,
          p_reserved_vnd: reservedVnd,
        }),
        signal: AbortSignal.timeout(10000),
      })
      if (!response.ok)
        return reply(503, 'Chưa kiểm tra được hạn mức đọc nhãn. Chưa gửi ảnh tới Luna.')
      const quota = await response.json()
      if (quota.status === 'duplicate')
        return reply(409, 'Lượt này đã được gửi. Không tự gọi lại để tránh tính phí hai lần.')
      if (quota.status === 'day_limit')
        return reply(
          429,
          'Đã hết 20 lượt đọc nhãn hôm nay cho toàn app. Ảnh vẫn được giữ.',
          'LABEL_DAY_LIMIT',
        )
      if (quota.status === 'month_limit')
        return reply(
          429,
          'Đã hết 600 lượt đọc nhãn tháng này cho toàn app. Ảnh vẫn được giữ.',
          'LABEL_MONTH_LIMIT',
        )
      if (quota.status !== 'reserved')
        return reply(503, 'Đọc nhãn đang tạm dừng. Bạn có thể nhập thủ công.')
    } catch {
      return reply(503, 'Chưa kiểm tra được hạn mức. Chưa gửi ảnh tới Luna.')
    }
    async function finish(status: string, usage?: { input: number; output: number }) {
      try {
        const response = await send(url + '/rest/v1/rpc/finish_label_scan', {
          method: 'POST',
          headers: adminHeaders,
          body: JSON.stringify({
            p_user_id: userId,
            p_request_id: requestId,
            p_status: status,
            p_input_tokens: usage?.input ?? null,
            p_output_tokens: usage?.output ?? null,
            p_charged_vnd: usage ? labelCostVnd(usage.input, usage.output) : null,
          }),
          signal: AbortSignal.timeout(5000),
        })
        if (!response.ok) deps.log?.({ stage: 'accounting', status: 503 })
      } catch {
        deps.log?.({ stage: 'accounting', status: 503 })
      }
    }
    stage = 'provider'
    let usage: { input: number; output: number } | undefined
    try {
      const response = await send('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: LABEL_MODEL,
          service_tier: 'default',
          store: false,
          max_completion_tokens: LABEL_MAX_OUTPUT,
          reasoning_effort: 'medium',
          messages: [
            {
              role: 'user',
              content: [
                { type: 'text', text: labelPrompt },
                { type: 'image_url', image_url: { url: image.url, detail: 'original' } },
              ],
            },
          ],
          response_format: {
            type: 'json_schema',
            json_schema: { name: 'nutrition_label', strict: true, schema: labelSchema },
          },
        }),
        signal: AbortSignal.timeout(45000),
      })
      if (!response.ok) {
        await finish('provider_error')
        return reply(
          response.status === 429 ? 429 : 502,
          'Luna chưa đọc được nhãn. Ảnh vẫn được giữ; không tự gửi lại.',
          'LABEL_PROVIDER_ERROR',
        )
      }
      const data = await response.json()
      const input = data.usage?.prompt_tokens,
        output = data.usage?.completion_tokens
      if ([input, output].every((n) => Number.isSafeInteger(n) && n >= 0)) usage = { input, output }
      if (usage && (usage.input > image.inputBound || usage.output > LABEL_MAX_OUTPUT)) {
        await finish('usage_exceeded', usage)
        return reply(503, 'Đọc nhãn tạm dừng để kiểm tra hạn mức chi phí.')
      }
      stage = 'output'
      const content = data.choices?.[0]?.message?.content
      if (
        data.choices?.[0]?.finish_reason !== 'stop' ||
        typeof content !== 'string' ||
        content.length > 20000
      )
        throw new Error('output')
      const draft = parseLabelDraft(JSON.parse(content))
      await finish('success', usage)
      return new Response(JSON.stringify(draft), { status: 200, headers })
    } catch {
      await finish(stage === 'output' ? 'invalid_output' : 'timeout', usage)
      return reply(
        502,
        stage === 'output'
          ? 'Số liệu trả về chưa hợp lệ. Giữ ảnh để sửa thủ công hoặc đọc lại.'
          : 'Chưa nhận được kết quả từ Luna. Ảnh vẫn được giữ; không tự gửi lại.',
      )
    }
  }
}

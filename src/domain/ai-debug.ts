import {
  draftTotals,
  parseFoodDraft,
  parseFoodDraftDebug,
  parseDraftRequest,
  type DraftRequest,
  type FoodDraftResult,
  type FoodDraftDebug,
} from '../../supabase/functions/_shared/food-draft.ts'

export function createAiDebugEntry(
  request: DraftRequest,
  result: FoodDraftResult | null,
  failure: { code: string; message: string; debug?: FoodDraftDebug } | null,
  durationMs: number,
  recordedAt = new Date().toISOString(),
) {
  const ai = result?.debug ?? failure?.debug
  const finalDraft = result ? parseFoodDraft(result) : null
  const aiResponse = ai ? parseFoodDraftDebug(ai) : null
  // Pick known fields only; never serialize clients, headers, account info or arbitrary response fields.
  const entry = {
    version: 1,
    requestId: request.requestId,
    recordedAt,
    durationMs: Math.max(0, Math.round(durationMs)),
    input: request.text,
    operation: request.action ?? 'analyze',
    selections: request.selections ?? [],
    date: request.date,
    previousDraft: request.previous ? parseFoodDraft(request.previous) : null,
    model: aiResponse?.model ?? null,
    promptVersion: aiResponse?.promptVersion ?? null,
    timings: aiResponse?.timings ?? null,
    aiResponseText: aiResponse?.responseText ?? null,
    aiDraft: aiResponse?.aiDraft ?? null,
    aiTotals: aiResponse?.aiDraft ? draftTotals(aiResponse.aiDraft) : null,
    finalDraft,
    finalTotals: finalDraft ? draftTotals(finalDraft) : null,
    error: failure ? { code: failure.code, message: failure.message } : null,
  }
  // Mask common credential formats if accidentally pasted into the food description/response.
  return JSON.parse(
    JSON.stringify(entry).replace(
      /\b(?:sb_(?:secret|publishable)_[A-Za-z0-9_-]+|AIza[A-Za-z0-9_-]{20,}|eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+|Bearer\s+[A-Za-z0-9_.-]+)/g,
      '[REDACTED]',
    ),
  ) as typeof entry
}
export type AiDebugEntry = ReturnType<typeof createAiDebugEntry>

// Start only when a user sends a request; keep clock/diagnostics outside React rendering.
export function startAiDebugTrace(request: DraftRequest) {
  const startedAt = performance.now()
  return (result: FoodDraftResult | null, failure: Parameters<typeof createAiDebugEntry>[2]) =>
    createAiDebugEntry(request, result, failure, performance.now() - startedAt)
}

export function parseAiDebugEntry(value: unknown): AiDebugEntry {
  if (!value || typeof value !== 'object' || Array.isArray(value))
    throw new Error('Log không hợp lệ.')
  const row = value as Record<string, unknown>
  if (
    row.version !== 1 ||
    typeof row.recordedAt !== 'string' ||
    !/^\d{4}-\d{2}-\d{2}T/.test(row.recordedAt) ||
    !Number.isFinite(Date.parse(row.recordedAt)) ||
    typeof row.durationMs !== 'number' ||
    !Number.isFinite(row.durationMs) ||
    row.durationMs < 0 ||
    row.durationMs > 600000
  )
    throw new Error('Thời gian log không hợp lệ.')
  const request = parseDraftRequest({
    requestId: row.requestId,
    text: row.input,
    date: row.date,
    today: row.date,
    previous: row.previousDraft,
    action: row.operation ?? 'analyze',
    selections: row.selections ?? [],
    debug: true,
  })
  const debug =
    row.model === null && row.promptVersion === null
      ? undefined
      : parseFoodDraftDebug({
          version: 1,
          model: row.model,
          promptVersion: row.promptVersion,
          responseText: row.aiResponseText,
          aiDraft: row.aiDraft,
          ...(row.timings ? { timings: row.timings } : {}),
        })
  let failure: { code: string; message: string; debug?: FoodDraftDebug } | null = null
  if (row.error !== null) {
    if (!row.error || typeof row.error !== 'object') throw new Error('Lỗi log không hợp lệ.')
    const error = row.error as Record<string, unknown>
    if (
      typeof error.code !== 'string' ||
      !/^[A-Z_]{1,80}$/.test(error.code) ||
      typeof error.message !== 'string' ||
      error.message.length > 500
    )
      throw new Error('Lỗi log không hợp lệ.')
    failure = { code: error.code, message: error.message, debug }
  }
  const result =
    row.finalDraft === null
      ? null
      : {
          ...parseFoodDraft(row.finalDraft),
          ...(debug ? { debug } : {}),
        }
  if (!result && !failure) throw new Error('Log thiếu kết quả hoặc lỗi.')
  // Recompute totals and discard unknown fields before writing any file.
  return createAiDebugEntry(request, result, failure, row.durationMs, row.recordedAt)
}

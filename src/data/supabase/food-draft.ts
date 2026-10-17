import type { SupabaseClient } from '@supabase/supabase-js'
import {
  parseFoodDraft,
  parseDraftRequest,
  parseFoodDraftDebug,
  type AnalyzeFoodDraft,
  type FoodDraftDebug,
} from '../../../supabase/functions/_shared/food-draft.ts'

export class FoodDraftApiError extends Error {
  code: string
  retryAfterSeconds: number
  debug?: FoodDraftDebug
  constructor(message: string, code: string, retryAfterSeconds = 0, debug?: FoodDraftDebug) {
    super(message)
    this.name = 'FoodDraftApiError'
    this.code = code
    this.retryAfterSeconds = Math.min(86400, Math.max(0, Math.ceil(retryAfterSeconds)))
    this.debug = debug
  }
}
export function retryWaitLabel(seconds: number): string {
  if (seconds >= 3600) return Math.ceil(seconds / 3600) + ' giờ'
  if (seconds >= 60) return Math.ceil(seconds / 60) + ' phút'
  return seconds + ' giây'
}

export function createFoodDraftApi(client: SupabaseClient): AnalyzeFoodDraft {
  return async (input, signal) => {
    const request = parseDraftRequest(input)
    const { data, error } = await client.functions.invoke('food-draft', {
      body: request,
      signal: signal ?? AbortSignal.timeout(120000),
    })
    if (error) {
      if (error.context instanceof Response) {
        const response = await error.context.json().catch(() => null)
        if (typeof response?.error === 'string' && response.error.length < 500)
          throw new FoodDraftApiError(
            response.error,
            typeof response.code === 'string' && response.code.length < 80
              ? response.code
              : 'AI_REQUEST_ERROR',
            typeof response.retryAfterSeconds === 'number' &&
            Number.isFinite(response.retryAfterSeconds)
              ? response.retryAfterSeconds
              : 0,
            response.debug ? parseFoodDraftDebug(response.debug) : undefined,
          )
      }
      throw new Error('Chưa kết nối được AI. Giữ bản nháp và thử lại; không tự gọi lại.')
    }
    return {
      ...parseFoodDraft(data),
      ...(data?.debug ? { debug: parseFoodDraftDebug(data.debug) } : {}),
    }
  }
}

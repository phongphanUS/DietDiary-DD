import type { SupabaseClient } from '@supabase/supabase-js'
import {
  parseLabelDraft,
  type ScanLabel,
} from '../../../supabase/functions/_shared/nutrition-label.ts'

export function createLabelScanner(client: SupabaseClient): ScanLabel {
  return async (input, signal) => {
    const { data, error } = await client.functions.invoke('nutrition-label', {
      body: input,
      signal: signal
        ? AbortSignal.any([signal, AbortSignal.timeout(100000)])
        : AbortSignal.timeout(100000),
    })
    if (error) {
      if (error.context instanceof Response) {
        const body = await error.context.json().catch(() => null)
        if (typeof body?.error === 'string' && body.error.length <= 350) throw new Error(body.error)
      }
      throw new Error('Chưa nhận được kết quả đọc nhãn. Ảnh vẫn được giữ; không tự gửi lại.')
    }
    return parseLabelDraft(data)
  }
}

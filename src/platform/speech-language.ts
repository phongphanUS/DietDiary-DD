import { nativeSpeechDiagnostic } from './system-speech.ts'

export type LanguageSetupStatus = 'ready' | 'scheduled' | 'detached'
export type NativeLanguageApi = {
  downloadLanguage: (options: { requestId: string; serviceId: string }) => Promise<unknown>
  detachLanguage: (options: { requestId: string }) => Promise<void>
}

export function languageSetupError(error: unknown): string {
  const code = (error as { code?: unknown } | null)?.code
  if (code === 'DOWNLOAD_UNAVAILABLE' || code === 'UNIMPLEMENTED')
    return 'Dịch vụ hoặc phiên bản Android này chưa hỗ trợ theo dõi tải ngôn ngữ. Kiểm tra tiếng Việt trong cài đặt dịch vụ.'
  if (code === 'DOWNLOAD_TIMEOUT')
    return 'Chưa nhận được xác nhận tải xong. Dịch vụ có thể vẫn đang tải; thử lại micro sau hoặc kiểm tra cài đặt dịch vụ.'
  if (code === 'BUSY')
    return 'Chờ lượt nhận giọng nói hiện tại kết thúc rồi thử thiết lập tiếng Việt.'
  return 'Chưa chuẩn bị được dữ liệu tiếng Việt. Kiểm tra mạng và cài đặt ngôn ngữ của dịch vụ rồi thử lại.'
}

export function languageSetupDiagnostic(error: unknown): string {
  const code = (error as { code?: unknown } | null)?.code
  const known = [
    'DOWNLOAD_UNAVAILABLE',
    'UNIMPLEMENTED',
    'DOWNLOAD_TIMEOUT',
    'BUSY',
    'DOWNLOAD_FAILED',
  ]
  const label = typeof code === 'string' && known.includes(code) ? code : 'DOWNLOAD_FAILED'
  return [label, nativeSpeechDiagnostic(error)].filter(Boolean).join(' · ')
}

// Explicit user action only. This adapter has no recognition method and cannot open the microphone.
export function startLanguageSetup(
  api: NativeLanguageApi,
  requestId: string,
  serviceId: string,
  events: {
    finish: (status: LanguageSetupStatus) => void
    fail: (message: string, diagnostic: string) => void
  },
) {
  let ended = false,
    launched = false
  void (async () => {
    await Promise.resolve()
    if (ended) return
    try {
      launched = true
      const value = await api.downloadLanguage({ requestId, serviceId })
      if (ended) return
      const status = (value as { status?: unknown } | null)?.status
      if (status !== 'ready' && status !== 'scheduled' && status !== 'detached')
        throw { code: 'DOWNLOAD_FAILED' }
      ended = true
      events.finish(status)
    } catch (error) {
      if (ended) return
      ended = true
      events.fail(languageSetupError(error), languageSetupDiagnostic(error))
    }
  })()
  return {
    detach() {
      if (ended) return
      ended = true
      if (launched) void api.detachLanguage({ requestId }).catch(() => {})
      events.finish('detached')
    },
  }
}

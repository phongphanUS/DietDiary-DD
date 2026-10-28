import type { SpeechCapture, SpeechError, SpeechEvents } from '../domain/speech-input.ts'

export type NativeSpeechResult = { text?: string; cancelled?: boolean }
export type NativeSpeechUpdate = { sessionId?: string; state?: string; text?: string }
export type NativeSpeechApi = {
  addListener: (
    event: 'speechUpdate',
    listener: (event: NativeSpeechUpdate) => void,
  ) => Promise<{ remove: () => Promise<void> }>
  recognize: (options: { sessionId: string; serviceId?: string }) => Promise<NativeSpeechResult>
  stop: (options: { sessionId: string }) => Promise<void>
  cancel: (options: { sessionId: string }) => Promise<void>
}

export function nativeSpeechError(error: unknown): SpeechError {
  const code = (error as { code?: string } | null)?.code
  const known: Record<string, SpeechError> = {
    UNAVAILABLE: 'unsupported',
    BUSY: 'busy',
    PERMISSION: 'permission',
    NETWORK: 'network',
    NO_SPEECH: 'no-speech',
    NO_MATCH: 'no-match',
    TOO_LONG: 'too-long',
    AUDIO: 'audio',
    TIMEOUT: 'timeout',
    LANGUAGE: 'language',
    LANGUAGE_MISSING: 'language-missing',
    UNIMPLEMENTED: 'bridge',
    UNAVAILABLE_PLUGIN: 'bridge',
    SERVICE_START: 'service-start',
    CLIENT: 'service-client',
    SERVER: 'service-server',
  }
  return code && Object.hasOwn(known, code) ? known[code] : 'failed'
}

// Project only finite numeric metadata and known stages; never show raw bridge errors.
export function nativeSpeechDiagnostic(error: unknown): string {
  const data = (error as { data?: unknown } | null)?.data
  if (!data || typeof data !== 'object') return ''
  const detail = data as Record<string, unknown>
  const parts: string[] = []
  if (
    typeof detail.androidCode === 'number' &&
    Number.isInteger(detail.androidCode) &&
    detail.androidCode >= 0 &&
    detail.androidCode <= 100
  )
    parts.push(`Android ${detail.androidCode}`)
  if (
    typeof detail.elapsedMs === 'number' &&
    Number.isFinite(detail.elapsedMs) &&
    detail.elapsedMs >= 0 &&
    detail.elapsedMs <= 120000
  )
    parts.push(`${Math.round(detail.elapsedMs)} ms`)
  const stages: Record<string, string> = {
    starting: 'Chưa sẵn sàng',
    listening: 'Đã mở micro',
    speech: 'Đã phát hiện lời nói',
    ending: 'Đang chờ kết quả',
    language_setup: 'Chuẩn bị tiếng Việt',
  }
  if (typeof detail.stage === 'string' && Object.hasOwn(stages, detail.stage))
    parts.push(stages[detail.stage])
  return parts.join(' · ')
}

export function startNativeSpeech(
  api: NativeSpeechApi,
  sessionId: string,
  events: SpeechEvents,
  serviceId?: string,
): SpeechCapture {
  let ended = false,
    launched = false,
    stopping = false,
    ready = false
  let listener: Awaited<ReturnType<NativeSpeechApi['addListener']>> | undefined
  function cleanup() {
    ended = true
    if (listener) void listener.remove().catch(() => {})
    listener = undefined
  }
  function fail(error: unknown) {
    if (ended) return
    events.diagnostic?.(nativeSpeechDiagnostic(error))
    cleanup()
    void api.cancel({ sessionId }).catch(() => {})
    events.fail(nativeSpeechError(error))
  }
  function sendStop() {
    void api.stop({ sessionId }).catch(fail)
  }
  void (async () => {
    try {
      const handle = await api.addListener('speechUpdate', (update) => {
        if (ended || update.sessionId !== sessionId) return
        if (update.state === 'listening') {
          if (ready) return
          ready = true
          events.ready()
          if (stopping) sendStop()
        } else if (update.state === 'ending') {
          stopping = true
          events.ending?.()
        } else if (update.state === 'partial' && typeof update.text === 'string') {
          if (update.text.length > 2000) fail({ code: 'TOO_LONG' })
          else events.preview(update.text)
        }
      })
      if (ended) {
        await handle.remove()
        return
      }
      listener = handle
      launched = true
      const result = await api.recognize({ sessionId, ...(serviceId ? { serviceId } : {}) })
      if (ended) return
      if (!result || typeof result !== 'object') {
        fail({ code: 'FAILED' })
        return
      }
      cleanup()
      if (result.cancelled) events.cancelled()
      else if (typeof result.text === 'string' && result.text.trim()) events.finish(result.text)
      else events.fail('no-speech')
    } catch (error) {
      fail(error)
    }
  })()
  return {
    stop() {
      if (ended || stopping) return
      stopping = true
      if (ready) sendStop()
    },
    cancel() {
      if (ended) return
      cleanup()
      if (launched) void api.cancel({ sessionId }).catch(() => {})
      events.cancelled()
    },
  }
}

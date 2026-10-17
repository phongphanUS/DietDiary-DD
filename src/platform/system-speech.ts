import type { SpeechCapture, SpeechError, SpeechEvents } from '../domain/speech-input.ts'

export type NativeSpeechResult = { text?: string; cancelled?: boolean }
export type NativeSpeechUpdate = { sessionId?: string; state?: string; text?: string }
export type NativeSpeechApi = {
  addListener: (
    event: 'speechUpdate',
    listener: (event: NativeSpeechUpdate) => void,
  ) => Promise<{ remove: () => Promise<void> }>
  recognize: (options: { sessionId: string }) => Promise<NativeSpeechResult>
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
    TOO_LONG: 'too-long',
    AUDIO: 'audio',
    TIMEOUT: 'timeout',
    LANGUAGE: 'language',
    UNIMPLEMENTED: 'bridge',
    UNAVAILABLE_PLUGIN: 'bridge',
  }
  return code && Object.hasOwn(known, code) ? known[code] : 'failed'
}

export function startNativeSpeech(
  api: NativeSpeechApi,
  sessionId: string,
  events: SpeechEvents,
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
      const result = await api.recognize({ sessionId })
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

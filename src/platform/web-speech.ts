import type { SpeechCapture, SpeechError, SpeechEvents } from '../domain/speech-input.ts'

// Small local contract: Web Speech is not declared by TypeScript's DOM library.
export interface BrowserRecognition {
  lang: string
  continuous: boolean
  interimResults: boolean
  maxAlternatives: number
  onstart: (() => void) | null
  onresult:
    | ((event: { results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }> }) => void)
    | null
  onerror: ((event: { error: string }) => void) | null
  onend: (() => void) | null
  start: () => void
  stop: () => void
  abort: () => void
}
export type RecognitionConstructor = new () => BrowserRecognition
export function recognitionError(code: string): SpeechError {
  if (['not-allowed', 'service-not-allowed', 'audio-capture'].includes(code)) return 'permission'
  if (code === 'network') return 'network'
  if (code === 'no-speech') return 'no-speech'
  if (['language-not-supported', 'not-supported'].includes(code)) return 'unsupported'
  return 'failed'
}

export function startWebSpeech(
  Recognition: RecognitionConstructor,
  events: SpeechEvents,
  durations = { listen: 45000, finish: 8000 },
): SpeechCapture {
  const recognition = new Recognition()
  recognition.lang = 'vi-VN'
  recognition.continuous = false
  recognition.interimResults = true
  recognition.maxAlternatives = 1
  let finished = false
  let finalText = ''
  let finishTimer: ReturnType<typeof setTimeout> | undefined
  function abort() {
    try {
      recognition.abort()
    } catch {
      /* Already stopped by the browser. */
    }
  }
  function cleanup() {
    finished = true
    clearTimeout(listenTimer)
    clearTimeout(finishTimer)
    recognition.onstart = recognition.onresult = recognition.onerror = recognition.onend = null
  }
  function complete() {
    if (finished) return
    cleanup()
    if (finalText.trim()) events.finish(finalText)
    else events.fail('no-speech')
  }
  function stop() {
    if (finished || finishTimer) return
    clearTimeout(listenTimer)
    finishTimer = setTimeout(() => {
      complete()
      abort()
    }, durations.finish)
    try {
      recognition.stop()
    } catch {
      complete()
      abort()
    }
  }
  recognition.onstart = () => {
    if (!finished) events.ready()
  }
  recognition.onresult = ({ results }) => {
    if (finished) return
    const finals: string[] = [],
      all: string[] = []
    for (let i = 0; i < results.length; i++) {
      const text = results[i][0]?.transcript ?? ''
      all.push(text)
      if (results[i].isFinal) finals.push(text)
    }
    // Browser results are cumulative; replace instead of appending duplicate events.
    finalText = finals.join(' ')
    if (all.join(' ').length > 2000) {
      cleanup()
      abort()
      events.fail('too-long')
      return
    }
    events.preview(all.join(' '))
  }
  recognition.onerror = ({ error }) => {
    if (finished) return
    cleanup()
    abort()
    if (error === 'aborted') events.cancelled()
    else events.fail(recognitionError(error))
  }
  recognition.onend = complete
  const listenTimer = setTimeout(stop, durations.listen)
  try {
    recognition.start()
  } catch {
    cleanup()
    abort()
    events.fail('failed')
  }
  return {
    stop,
    cancel() {
      if (finished) return
      cleanup()
      abort()
      events.cancelled()
    },
  }
}

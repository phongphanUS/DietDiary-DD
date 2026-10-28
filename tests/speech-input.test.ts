import assert from 'node:assert/strict'
import test from 'node:test'
import {
  inspectSystemSpeech,
  speechAvailabilityMessage,
} from '../src/domain/speech-availability.ts'
import {
  startNativeSpeech,
  nativeSpeechError,
  nativeSpeechDiagnostic,
  type NativeSpeechApi,
  type NativeSpeechResult,
  type NativeSpeechUpdate,
} from '../src/platform/system-speech.ts'
import {
  appendSpeech,
  createSpeechSession,
  type SpeechEvents,
  type SpeechCapture,
  type SpeechPhase,
} from '../src/domain/speech-input.ts'
import {
  startWebSpeech,
  recognitionError,
  type BrowserRecognition,
} from '../src/platform/web-speech.ts'

test('speech appends to current input without rewriting amounts, food names or accents', () => {
  assert.equal(appendSpeech('', 'Tôi ăn một lạng rưỡi ức gà'), 'Tôi ăn một lạng rưỡi ức gà')
  assert.equal(appendSpeech('150g gà', 'và nửa bát cơm'), '150g gà và nửa bát cơm')
  assert.equal(appendSpeech('Bỏ Oishi\n', 'gà còn 100 gram'), 'Bỏ Oishi\ngà còn 100 gram')
  assert.equal(appendSpeech('', '  0,5 lít sữa\u0000  '), '0,5 lít sữa')
})
test('speech rejects empty, invalid and overflowing results rather than silently truncating food amounts', () => {
  for (const value of [null, 12, {}, '', '  ', '\u0000'])
    assert.throws(() => appendSpeech('giữ câu cũ', value), /no-speech/)
  assert.equal(appendSpeech('', 'a'.repeat(2000)).length, 2000)
  assert.throws(() => appendSpeech('gà', 'a'.repeat(1998)), /too-long/)
  assert.throws(() => appendSpeech('', 'a'.repeat(2001)), /too-long/)
})

function sessionHarness(start?: (events: SpeechEvents) => SpeechCapture | Promise<SpeechCapture>) {
  let events!: SpeechEvents
  let starts = 0,
    stops = 0,
    cancels = 0
  const phases: SpeechPhase[] = [],
    results: string[] = [],
    errors: string[] = [],
    previews: string[] = []
  const session = createSpeechSession(
    (next) => {
      events = next
      starts++
      return start
        ? start(next)
        : {
            stop() {
              stops++
            },
            cancel() {
              cancels++
            },
          }
    },
    {
      phase: (value) => phases.push(value),
      preview: (value) => previews.push(value),
      finish: (value) => results.push(value),
      fail: (value) => errors.push(value),
    },
  )
  return {
    session,
    phases,
    results,
    errors,
    previews,
    get events() {
      return events
    },
    get starts() {
      return starts
    },
    get stops() {
      return stops
    },
    get cancels() {
      return cancels
    },
  }
}
test('rapid clicks start one recognition, preview is separate and terminal result applies once', async () => {
  const h = sessionHarness()
  await Promise.all([h.session.start(), h.session.start()])
  assert.equal(h.starts, 1)
  h.events.ready()
  h.events.preview('gà một trăm')
  assert.deepEqual(h.results, [])
  h.events.finish('gà 100g')
  h.events.finish('gà 100g')
  h.events.fail('network')
  assert.deepEqual(h.results, ['gà 100g'])
  assert.deepEqual(h.errors, [])
  assert.equal(h.phases.at(-1), 'idle')
})
test('cancel ignores late results and errors even after another session starts', async () => {
  const h = sessionHarness()
  await h.session.start()
  const old = h.events
  h.session.cancel()
  await h.session.start()
  old.finish('không được thêm')
  old.fail('network')
  old.preview('cũ')
  old.ready()
  h.events.finish('món mới')
  assert.deepEqual(h.results, ['món mới'])
  assert.deepEqual(h.errors, [])
  assert.equal(h.cancels, 1)
})
test('stop requested before async driver starts is delivered once and still accepts final result', async () => {
  let resolve!: (capture: SpeechCapture) => void
  let stopped = 0
  const h = sessionHarness(
    () =>
      new Promise((done) => {
        resolve = done
      }),
  )
  const pending = h.session.start()
  h.session.stop()
  h.session.stop()
  h.events.ready()
  resolve({
    stop() {
      stopped++
    },
    cancel() {},
  })
  await pending
  assert.equal(stopped, 1)
  assert.equal(h.phases.at(-1), 'stopping')
  h.events.finish('nửa bát cơm')
  assert.deepEqual(h.results, ['nửa bát cơm'])
})
test('unmount/cancel during async start disposes returned capture and does not insert text', async () => {
  let resolve!: (capture: SpeechCapture) => void
  let disposed = 0
  const h = sessionHarness(
    () =>
      new Promise((done) => {
        resolve = done
      }),
  )
  const pending = h.session.start()
  h.session.cancel()
  resolve({
    stop() {},
    cancel() {
      disposed++
    },
  })
  await pending
  h.events.finish('muộn')
  assert.equal(disposed, 1)
  assert.deepEqual(h.results, [])
})
test('driver failure releases busy state for retry without exposing provider details', async () => {
  const h = sessionHarness(() => {
    throw new Error('sensitive provider internals')
  })
  await h.session.start()
  await h.session.start()
  assert.deepEqual(h.errors, ['failed', 'failed'])
  assert.equal(h.starts, 2)
  assert.equal(h.phases.at(-1), 'idle')
})
test('native/system cancellation returns idle without inserting words or treating cancel as failure', async () => {
  const h = sessionHarness()
  await h.session.start()
  h.events.cancelled()
  h.events.finish('late')
  assert.deepEqual(h.errors, [])
  assert.deepEqual(h.results, [])
  assert.equal(h.phases.at(-1), 'idle')
})

class FakeRecognition implements BrowserRecognition {
  static latest: FakeRecognition
  constructor() {
    FakeRecognition.latest = this
  }
  lang = ''
  continuous = true
  interimResults = false
  maxAlternatives = 5
  onstart: BrowserRecognition['onstart'] = null
  onresult: BrowserRecognition['onresult'] = null
  onerror: BrowserRecognition['onerror'] = null
  onend: BrowserRecognition['onend'] = null
  stops = 0
  aborts = 0
  start() {
    this.onstart?.()
  }
  stop() {
    this.stops++
  }
  abort() {
    this.aborts++
  }
  result(...results: [string, boolean][]) {
    this.onresult?.({
      results: results.map(([transcript, isFinal]) => ({ isFinal, 0: { transcript } })),
    })
  }
}
function webHarness(durations?: { listen: number; finish: number }) {
  const results: string[] = [],
    errors: string[] = [],
    previews: string[] = []
  let cancellations = 0
  const capture = startWebSpeech(
    FakeRecognition,
    {
      ready() {},
      preview: (value) => previews.push(value),
      finish: (value) => results.push(value),
      fail: (code) => errors.push(code),
      cancelled() {
        cancellations++
      },
    },
    durations,
  )
  return {
    capture,
    recognition: FakeRecognition.latest,
    results,
    errors,
    previews,
    get cancellations() {
      return cancellations
    },
  }
}
test('web requests Vietnamese and commits cumulative results once; interim is not final', () => {
  const h = webHarness()
  assert.equal(h.recognition.lang, 'vi-VN')
  assert.equal(h.recognition.continuous, false)
  h.recognition.result(['100g gà', true], ['và cơm', false])
  assert.deepEqual(h.results, [])
  h.recognition.result(['100g gà', true], ['và nửa bát cơm', true])
  h.recognition.result(['100g gà', true], ['và nửa bát cơm', true])
  h.capture.stop()
  h.recognition.onend?.()
  assert.deepEqual(h.results, ['100g gà và nửa bát cơm'])
  assert.equal(h.recognition.onresult, null)
})
test('web silence/interim-only session never commits unconfirmed recognition', () => {
  const h = webHarness()
  h.recognition.result(['phở?', false])
  h.recognition.onend?.()
  assert.deepEqual(h.results, [])
  assert.deepEqual(h.errors, ['no-speech'])
})
test('web permission and network errors release handlers and cancel capture', () => {
  for (const [code, expected] of [
    ['not-allowed', 'permission'],
    ['audio-capture', 'permission'],
    ['network', 'network'],
    ['language-not-supported', 'unsupported'],
    ['unknown', 'failed'],
  ]) {
    const h = webHarness()
    h.recognition.onerror?.({ error: code })
    assert.deepEqual(h.errors, [expected])
    assert.equal(h.recognition.aborts, 1)
    assert.equal(h.recognition.onend, null)
    assert.deepEqual(h.results, [])
  }
  assert.equal(recognitionError('no-speech'), 'no-speech')
})
test('web cancellation discards final text and cannot leak it to the next input', () => {
  const h = webHarness()
  h.recognition.result(['không lưu', true])
  const late = h.recognition.onend
  h.capture.cancel()
  late?.()
  h.capture.cancel()
  assert.equal(h.cancellations, 1)
  assert.deepEqual(h.results, [])
  assert.equal(h.recognition.aborts, 1)
})
test('web refuses very long transcription without truncating or submitting it', () => {
  const h = webHarness()
  h.recognition.result(['a'.repeat(2001), true])
  assert.deepEqual(h.results, [])
  assert.deepEqual(h.errors, ['too-long'])
  assert.equal(h.recognition.aborts, 1)
})
test('web startup exceptions and provider aborted events do not leave microphone running', () => {
  class Failed extends FakeRecognition {
    start() {
      throw new Error('denied')
    }
  }
  const errors: string[] = []
  startWebSpeech(Failed, {
    ready() {},
    preview() {},
    finish() {
      assert.fail('no result expected')
    },
    fail: (value) => errors.push(value),
    cancelled() {},
  })
  assert.deepEqual(errors, ['failed'])
  const h = webHarness()
  h.recognition.onerror?.({ error: 'aborted' })
  assert.equal(h.cancellations, 1)
  assert.deepEqual(h.errors, [])
})
test('web stop timeout releases capture when recognizer never emits end', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const h = webHarness({ listen: 1000, finish: 10 })
  h.recognition.result(['150 gram gà', true])
  h.capture.stop()
  h.capture.stop()
  t.mock.timers.tick(10)
  assert.equal(h.recognition.stops, 1)
  assert.equal(h.recognition.aborts, 1)
  assert.deepEqual(h.results, ['150 gram gà'])
})
test('web listening timeout bounds capture even if device never sends speech or an error', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const h = webHarness({ listen: 5, finish: 5 })
  t.mock.timers.tick(5)
  t.mock.timers.tick(5)
  assert.equal(h.recognition.stops, 1)
  assert.equal(h.recognition.aborts, 1)
  assert.deepEqual(h.errors, ['no-speech'])
})

function systemHarness(recognize: NativeSpeechApi['recognize']) {
  const results: string[] = [],
    errors: string[] = []
  let cancelled = 0
  const capture = startNativeSpeech(
    {
      addListener: async () => ({ remove: async () => {} }),
      recognize,
      stop: async () => {},
      cancel: async () => {},
    },
    'test-session',
    {
      ready() {},
      preview() {},
      finish: (value) => results.push(value),
      fail: (code) => errors.push(code),
      cancelled() {
        cancelled++
      },
    },
  )
  return {
    capture,
    results,
    errors,
    get cancelled() {
      return cancelled
    },
  }
}
const flush = () => new Promise<void>((resolve) => setImmediate(resolve))
test('native bridge returns text only and handles empty or user-cancelled system Activity', async () => {
  const success = systemHarness(async () => ({ text: 'Tôi ăn 2 quả trứng và nửa bát cơm' }))
  const empty = systemHarness(async () => ({ text: '' }))
  const cancel = systemHarness(async () => ({ cancelled: true }))
  await flush()
  assert.deepEqual(success.results, ['Tôi ăn 2 quả trứng và nửa bát cơm'])
  assert.deepEqual(empty.errors, ['no-speech'])
  assert.equal(cancel.cancelled, 1)
  assert.deepEqual(cancel.results, [])
})
test('native bridge redacts errors and translates unsupported/busy/permission states', async () => {
  for (const [code, expected] of [
    ['UNAVAILABLE', 'unsupported'],
    ['BUSY', 'busy'],
    ['PERMISSION', 'permission'],
    ['SECRET_ERROR', 'failed'],
  ]) {
    const h = systemHarness(async () => {
      throw { code, message: 'private native details' }
    })
    await flush()
    assert.deepEqual(h.errors, [expected])
  }
})
test('native bridge cancellation before launch prevents opening the system microphone', async () => {
  let opens = 0
  const h = systemHarness(async () => {
    opens++
    return { text: 'không thêm' }
  })
  h.capture.cancel()
  await flush()
  assert.equal(opens, 0)
  assert.deepEqual(h.results, [])
  assert.deepEqual(h.errors, [])
})
test('native bridge ignores results returning after the input was closed', async () => {
  let resolve!: (result: { text: string }) => void
  const h = systemHarness(
    () =>
      new Promise((done) => {
        resolve = done
      }),
  )
  await flush()
  h.capture.cancel()
  resolve({ text: 'muộn' })
  await flush()
  assert.deepEqual(h.results, [])
  assert.deepEqual(h.errors, [])
})

test('native cancellation is visible once and is separate from capture cleanup', async () => {
  let events!: SpeechEvents
  let cancelled = 0
  const session = createSpeechSession(
    (next) => {
      events = next
      return { stop() {}, cancel() {} }
    },
    {
      phase() {},
      preview() {},
      finish() {
        assert.fail('no transcript')
      },
      fail() {
        assert.fail('not a provider error')
      },
      cancelled() {
        cancelled++
      },
    },
  )
  await session.start()
  events.cancelled()
  events.cancelled()
  assert.equal(cancelled, 1)
  await session.start()
  session.cancel()
  events.cancelled()
  assert.equal(cancelled, 1)
})
test('availability distinguishes an unavailable provider from a broken native bridge', async () => {
  assert.deepEqual(await inspectSystemSpeech(async () => ({ available: false })), {
    available: false,
    reason: 'unavailable',
    provider: undefined,
    services: undefined,
    canDownloadLanguage: false,
    preferredServiceId: 'system',
    microphone: undefined,
  })
  assert.deepEqual(
    await inspectSystemSpeech(async () => {
      throw { code: 'UNIMPLEMENTED', message: 'internal details' }
    }),
    {
      available: false,
      reason: 'bridge',
    },
  )
})
test('availability validates bridge payload and ignores untrusted diagnostic fields', async () => {
  for (const value of [null, 1, 'yes', {}, { available: 'true' }])
    assert.deepEqual(await inspectSystemSpeech(async () => value), {
      available: false,
      reason: 'bridge',
    })
  const result = await inspectSystemSpeech(async () => ({
    available: true,
    provider: { email: 'not a provider' },
    microphone: 'unknown',
    token: 'not copied',
  }))
  assert.deepEqual(result, {
    available: true,
    reason: undefined,
    provider: undefined,
    services: undefined,
    canDownloadLanguage: false,
    preferredServiceId: 'system',
    microphone: undefined,
  })
})
test('DietDiary microphone denial is shown explicitly without reporting a missing recognition service', async () => {
  const result = await inspectSystemSpeech(async () => ({
    available: true,
    provider: 'Google',
    microphone: 'denied',
  }))
  assert.equal(result.available, true)
  assert.equal(result.microphone, 'denied')
  assert.match(speechAvailabilityMessage(result, true), /DietDiary.*quyền Micro/)
  assert.equal(speechAvailabilityMessage({ available: true, microphone: 'granted' }, true), '')
})
test('availability explains HTTP LAN, missing Android provider and bridge problems differently', () => {
  assert.match(speechAvailabilityMessage({ available: false, reason: 'insecure' }, false), /HTTPS/)
  assert.match(
    speechAvailabilityMessage({ available: false, reason: 'unavailable' }, true),
    /ứng dụng Google/,
  )
  assert.match(speechAvailabilityMessage({ available: false, reason: 'bridge' }, true), /APK/)
})
test('unregistered native recognition method reports a bridge error rather than microphone denial', async () => {
  const h = systemHarness(async () => {
    throw { code: 'UNIMPLEMENTED' }
  })
  await flush()
  assert.deepEqual(h.errors, ['bridge'])
})

function streamingNative() {
  let update!: (value: NativeSpeechUpdate) => void
  let resolve!: (value: NativeSpeechResult) => void
  let reject!: (error: unknown) => void
  let ready = 0,
    ending = 0,
    removed = 0,
    stopped = 0,
    cancelled = 0,
    launched = 0
  const previews: string[] = [],
    results: string[] = [],
    errors: string[] = []
  const api: NativeSpeechApi = {
    addListener: async (_, callback) => {
      update = callback
      return {
        remove: async () => {
          removed++
        },
      }
    },
    recognize: (options) => {
      assert.equal(options.sessionId, 'current')
      launched++
      return new Promise((yes, no) => {
        resolve = yes
        reject = no
      })
    },
    stop: async (options) => {
      assert.equal(options.sessionId, 'current')
      stopped++
    },
    cancel: async (options) => {
      assert.equal(options.sessionId, 'current')
      cancelled++
    },
  }
  const capture = startNativeSpeech(api, 'current', {
    ready() {
      ready++
    },
    ending() {
      ending++
    },
    preview: (value) => previews.push(value),
    finish: (value) => results.push(value),
    fail: (code) => errors.push(code),
    cancelled() {},
  })
  return {
    capture,
    results,
    errors,
    previews,
    update: (value: NativeSpeechUpdate) => update(value),
    resolve: (value: NativeSpeechResult) => resolve(value),
    reject: (value: unknown) => reject(value),
    get counts() {
      return { ready, ending, removed, stopped, cancelled, launched }
    },
  }
}
test('native waits for actual microphone ready and receives partial text only for its own session', async () => {
  const h = streamingNative()
  await flush()
  assert.equal(h.counts.ready, 0) // Permission request is not microphone ready.
  h.update({ sessionId: 'old', state: 'listening' })
  h.update({ sessionId: 'old', state: 'partial', text: 'không thêm' })
  assert.deepEqual(h.previews, [])
  h.update({ sessionId: 'current', state: 'listening' })
  h.update({ sessionId: 'current', state: 'partial', text: '150 gram gà' })
  assert.equal(h.counts.ready, 1)
  assert.deepEqual(h.previews, ['150 gram gà'])
  assert.deepEqual(h.results, [])
  h.resolve({ text: '150 gram gà và cơm' })
  await flush()
  assert.deepEqual(h.results, ['150 gram gà và cơm'])
  assert.equal(h.counts.removed, 1)
})
test('native stop waits for permission/ready and sends one stop despite duplicate ready callbacks', async () => {
  const h = streamingNative()
  h.capture.stop()
  h.capture.stop()
  await flush()
  assert.equal(h.counts.stopped, 0)
  h.update({ sessionId: 'current', state: 'listening' })
  h.update({ sessionId: 'current', state: 'listening' })
  h.update({ sessionId: 'current', state: 'ending' })
  assert.equal(h.counts.stopped, 1)
  assert.equal(h.counts.ending, 1)
  h.resolve({ text: 'gà 100g' })
  await flush()
  assert.deepEqual(h.results, ['gà 100g'])
})
test('native cancel reaches Android, releases subscription and suppresses late words', async () => {
  const h = streamingNative()
  await flush()
  h.capture.cancel()
  h.capture.cancel()
  h.update({ sessionId: 'current', state: 'partial', text: 'muộn' })
  h.resolve({ text: 'muộn' })
  await flush()
  assert.equal(h.counts.cancelled, 1)
  assert.equal(h.counts.removed, 1)
  assert.deepEqual(h.results, [])
  assert.deepEqual(h.previews, [])
})
test('native denial and service-specific errors are mapped without leaking raw errors', async () => {
  for (const [code, expected] of [
    ['PERMISSION', 'permission'],
    ['AUDIO', 'audio'],
    ['TIMEOUT', 'timeout'],
    ['LANGUAGE', 'language'],
    ['LANGUAGE_MISSING', 'language-missing'],
    ['NETWORK', 'network'],
    ['NO_SPEECH', 'no-speech'],
    ['NO_MATCH', 'no-match'],
    ['TOO_LONG', 'too-long'],
    ['__proto__', 'failed'],
  ]) {
    assert.equal(nativeSpeechError({ code, message: 'internal secret detail' }), expected)
  }
  const h = streamingNative()
  await flush()
  h.reject({ code: 'PERMISSION' })
  await flush()
  assert.deepEqual(h.errors, ['permission'])
  assert.equal(h.counts.removed, 1)
})
test('native partial transcription limit aborts capture instead of truncating quantities', async () => {
  const h = streamingNative()
  await flush()
  h.update({ sessionId: 'current', state: 'partial', text: 'a'.repeat(2001) })
  h.resolve({ text: 'late result' })
  await flush()
  assert.deepEqual(h.errors, ['too-long'])
  assert.deepEqual(h.results, [])
  assert.equal(h.counts.cancelled, 1)
})
test('natural end-of-speech marks the session as waiting for results and still accepts final words', async () => {
  const h = sessionHarness()
  await h.session.start()
  h.events.ready()
  h.events.ending?.()
  assert.equal(h.phases.at(-1), 'stopping')
  h.session.stop()
  assert.equal(h.stops, 0)
  h.events.finish('2 quả trứng')
  assert.deepEqual(h.results, ['2 quả trứng'])
})
test('native availability allows first-use permission prompt and tells user which app requests it', async () => {
  const value = await inspectSystemSpeech(async () => ({ available: true, microphone: 'prompt' }))
  assert.equal(value.microphone, 'prompt')
  assert.match(speechAvailabilityMessage(value, true), /DietDiary.*quyền Micro/)
})

test('Android service discovery accepts only bounded choices and a preferred installed service', async () => {
  const value = await inspectSystemSpeech(async () => ({
    available: true,
    services: [
      { id: 'google/ActualService', label: 'Google' },
      { id: '', label: 'invalid' },
      { id: 'bad', label: 10 },
      null,
    ],
    preferredServiceId: 'google/ActualService',
  }))
  assert.deepEqual(value.services, [{ id: 'google/ActualService', label: 'Google' }])
  assert.equal(value.preferredServiceId, 'google/ActualService')
  const stale = await inspectSystemSpeech(async () => ({
    available: true,
    services: [],
    preferredServiceId: 'removed/Service',
  }))
  assert.equal(stale.preferredServiceId, 'system')
})

test('native forwards explicit service selection while keeping old callers compatible', async () => {
  let selected: unknown
  const h = systemHarness(async (options) => {
    selected = options
    return { text: '150 gram gà' }
  })
  await flush()
  // Legacy callers omit serviceId and still use the native preferred provider.
  assert.equal((selected as { serviceId?: string }).serviceId, undefined)
  const api: NativeSpeechApi = {
    addListener: async () => ({ remove: async () => {} }),
    recognize: async (options) => {
      selected = options
      return { text: 'gà' }
    },
    stop: async () => {},
    cancel: async () => {},
  }
  startNativeSpeech(
    api,
    'chosen',
    {
      ready() {},
      preview() {},
      finish() {},
      fail() {},
      cancelled() {},
    },
    'google/ActualService',
  )
  await flush()
  assert.deepEqual(selected, { sessionId: 'chosen', serviceId: 'google/ActualService' })
  assert.deepEqual(h.results, ['150 gram gà'])
})

test('immediate Android failures retain diagnostic code and duration but never raw exception content', () => {
  assert.equal(nativeSpeechError({ code: 'SERVICE_START' }), 'service-start')
  assert.equal(nativeSpeechError({ code: 'CLIENT' }), 'service-client')
  assert.equal(nativeSpeechError({ code: 'SERVER' }), 'service-server')
  assert.equal(
    nativeSpeechDiagnostic({
      message: 'secret/raw exception',
      data: { androidCode: 5, elapsedMs: 400, stage: 'starting', transcript: 'private food' },
    }),
    'Android 5 · 400 ms · Chưa sẵn sàng',
  )
  assert.equal(
    nativeSpeechDiagnostic({ data: { androidCode: '5', elapsedMs: NaN, stage: '__proto__' } }),
    '',
  )
  assert.equal(
    nativeSpeechDiagnostic({
      data: { androidCode: -1, elapsedMs: 9999999, stage: 'secret/token' },
    }),
    '',
  )
  assert.equal(nativeSpeechDiagnostic(null), '')
})

test('native service failure emits diagnostics before terminal cleanup and keeps input untouched', async () => {
  const observed: string[] = []
  let removed = 0
  startNativeSpeech(
    {
      addListener: async () => ({
        remove: async () => {
          removed++
        },
      }),
      recognize: async () => {
        throw { code: 'SERVER', data: { androidCode: 4, elapsedMs: 390, stage: 'starting' } }
      },
      stop: async () => {},
      cancel: async () => {},
    },
    'failed-service',
    {
      ready() {},
      preview() {},
      finish() {
        assert.fail('No transcript must be added')
      },
      cancelled() {},
      diagnostic: (value) => observed.push(value),
      fail: (value) => observed.push(value),
    },
  )
  await flush()
  assert.deepEqual(observed, ['Android 4 · 390 ms · Chưa sẵn sàng', 'service-server'])
  assert.equal(removed, 1)
})

test('cancelled sessions suppress late diagnostics as well as late transcripts', async () => {
  let events!: SpeechEvents
  const diagnostics: string[] = []
  const session = createSpeechSession(
    (next) => {
      events = next
      return { stop() {}, cancel() {} }
    },
    {
      phase() {},
      preview() {},
      finish() {
        assert.fail('late transcript')
      },
      fail() {
        assert.fail('late error')
      },
      diagnostic: (value) => diagnostics.push(value),
    },
  )
  await session.start()
  events.diagnostic?.('Android 5 · 400 ms')
  session.cancel()
  events.diagnostic?.('late diagnostics')
  events.finish('late text')
  events.fail('service-start')
  assert.deepEqual(diagnostics, ['Android 5 · 400 ms'])
})

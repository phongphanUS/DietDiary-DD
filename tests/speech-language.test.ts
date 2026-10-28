import assert from 'node:assert/strict'
import test from 'node:test'
import {
  startLanguageSetup,
  languageSetupError,
  languageSetupDiagnostic,
  type NativeLanguageApi,
} from '../src/platform/speech-language.ts'

const flush = () => new Promise<void>((resolve) => setImmediate(resolve))
function harness() {
  let resolve!: (value: unknown) => void
  let reject!: (error: unknown) => void
  const requests: unknown[] = [],
    detached: unknown[] = [],
    statuses: string[] = [],
    errors: string[] = []
  const api: NativeLanguageApi = {
    downloadLanguage(options) {
      requests.push(options)
      return new Promise((yes, no) => {
        resolve = yes
        reject = no
      })
    },
    async detachLanguage(options) {
      detached.push(options)
    },
  }
  const setup = startLanguageSetup(api, 'language-request', 'google/DiscoveredService', {
    finish: (status) => statuses.push(status),
    fail: (message, detail) => errors.push(message + '|' + detail),
  })
  return {
    setup,
    requests,
    detached,
    statuses,
    errors,
    resolve: (value: unknown) => resolve(value),
    reject: (value: unknown) => reject(value),
  }
}

test('language setup targets the selected provider with its own request ID', async () => {
  const h = harness()
  assert.deepEqual(h.requests, [])
  await flush()
  assert.deepEqual(h.requests, [
    { requestId: 'language-request', serviceId: 'google/DiscoveredService' },
  ])
  assert.deepEqual(h.statuses, [])
  h.resolve({ status: 'ready' })
  await flush()
  assert.deepEqual(h.statuses, ['ready'])
  h.setup.detach()
  assert.deepEqual(h.detached, [])
})

test('scheduled language download is not reported as ready', async () => {
  const h = harness()
  await flush()
  h.resolve({ status: 'scheduled' })
  await flush()
  assert.deepEqual(h.statuses, ['scheduled'])
  assert.deepEqual(h.errors, [])
})

test('detaching before dispatch never starts a model download', async () => {
  const h = harness()
  h.setup.detach()
  h.setup.detach()
  await flush()
  assert.deepEqual(h.requests, [])
  assert.deepEqual(h.detached, [])
  assert.deepEqual(h.statuses, ['detached'])
})

test('closing setup detaches the matching request and suppresses late completion', async () => {
  const h = harness()
  await flush()
  h.setup.detach()
  h.setup.detach()
  h.resolve({ status: 'ready' })
  await flush()
  assert.deepEqual(h.detached, [{ requestId: 'language-request' }])
  assert.deepEqual(h.statuses, ['detached'])
  assert.deepEqual(h.errors, [])
})

test('late setup errors after detach do not overwrite the next form', async () => {
  const h = harness()
  await flush()
  h.setup.detach()
  h.reject({ code: 'DOWNLOAD_FAILED', message: 'private native message' })
  await flush()
  assert.deepEqual(h.errors, [])
  assert.deepEqual(h.statuses, ['detached'])
})

test('invalid bridge responses are never accepted as a completed language download', async () => {
  for (const value of [null, undefined, {}, { status: 'success' }, { status: true }]) {
    const h = harness()
    await flush()
    h.resolve(value)
    await flush()
    assert.deepEqual(h.statuses, [])
    assert.equal(h.errors.length, 1)
  }
})

test('setup errors expose only allowed numeric diagnostic fields', async () => {
  const h = harness()
  await flush()
  h.reject({
    code: 'DOWNLOAD_FAILED',
    message: 'private token/transcript',
    data: { androidCode: 13, token: 'private' },
  })
  await flush()
  assert.equal(h.errors.length, 1)
  assert.match(h.errors[0], /Android 13$/)
  assert.doesNotMatch(h.errors[0], /private|transcript|token/)
  assert.match(languageSetupError({ code: 'DOWNLOAD_TIMEOUT' }), /có thể vẫn đang tải/)
  assert.match(languageSetupError({ code: 'DOWNLOAD_UNAVAILABLE' }), /cài đặt dịch vụ/)
})

test('synchronous bridge failures also release setup without exposing native exceptions', async () => {
  const failures: string[] = []
  startLanguageSetup(
    {
      downloadLanguage() {
        throw { code: 'UNIMPLEMENTED', message: 'internal bridge detail' }
      },
      async detachLanguage() {},
    },
    'new-request',
    'system',
    {
      finish() {
        assert.fail('not ready')
      },
      fail: (message) => failures.push(message),
    },
  )
  await flush()
  assert.equal(failures.length, 1)
  assert.match(failures[0], /cài đặt dịch vụ/)
  assert.doesNotMatch(failures[0], /internal/)
})

test('setup diagnostic distinguishes bridge failures even without an Android code', () => {
  assert.equal(
    languageSetupDiagnostic({ code: 'UNIMPLEMENTED', message: 'secret' }),
    'UNIMPLEMENTED',
  )
  assert.equal(languageSetupDiagnostic({ code: 'private provider message' }), 'DOWNLOAD_FAILED')
  assert.equal(languageSetupDiagnostic(null), 'DOWNLOAD_FAILED')
  assert.equal(
    languageSetupDiagnostic({
      code: 'DOWNLOAD_FAILED',
      data: { androidCode: 15, elapsedMs: 68, stage: 'language_setup', token: 'secret' },
    }),
    'DOWNLOAD_FAILED · Android 15 · 68 ms · Chuẩn bị tiếng Việt',
  )
})

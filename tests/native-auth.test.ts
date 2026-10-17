import assert from 'node:assert/strict'
import test from 'node:test'
import {
  createNativeAuthFlow,
  parseNativeCallback,
  NATIVE_AUTH_REDIRECT,
  type NativeAuthResult,
} from '../src/domain/native-auth.ts'
import { createFoodDraftHandler } from '../supabase/functions/_shared/food-draft-handler.ts'

test('Android callback accepts only exact route and one PKCE code', () => {
  assert.deepEqual(parseNativeCallback(NATIVE_AUTH_REDIRECT + '?code=fixture-code'), {
    code: 'fixture-code',
  })
  for (const url of [
    'https://localhost/?code=x',
    'com.dietdiary.app://evil/callback?code=x',
    'com.dietdiary.app://auth/other?code=x',
    'com.dietdiary.app://auth:123/callback?code=x',
    'com.dietdiary.app://user@auth/callback?code=x',
    'not-a-url',
    NATIVE_AUTH_REDIRECT + '#access_token=fixture',
  ])
    assert.equal(parseNativeCallback(url), null)
  for (const url of [
    NATIVE_AUTH_REDIRECT,
    NATIVE_AUTH_REDIRECT + '?code=',
    NATIVE_AUTH_REDIRECT + '?code=x&code=y',
    NATIVE_AUTH_REDIRECT + '?code=x%20y',
    NATIVE_AUTH_REDIRECT + '?code=' + 'x'.repeat(2049),
    NATIVE_AUTH_REDIRECT + '?error=access_denied',
  ])
    assert.deepEqual(parseNativeCallback(url), { error: true })
})
test('warm/cold duplicated callback exchanges once and never trusts tokens', async () => {
  const codes: string[] = [],
    events: NativeAuthResult[] = []
  const flow = createNativeAuthFlow(
    async (code) => {
      codes.push(code)
      return true
    },
    (e) => events.push(e),
  )
  const url = NATIVE_AUTH_REDIRECT + '?code=fixture-code'
  assert.equal(await flow.handleUrl(url), true)
  await flow.handleUrl(url)
  assert.deepEqual(codes, ['fixture-code'])
  assert.deepEqual(events, [{ status: 'success' }])
  assert.equal(await flow.handleUrl(NATIVE_AUTH_REDIRECT + '#access_token=other'), false)
})
test('cancel returns login button to usable state; successful callback is not later cancelled', async () => {
  const events: NativeAuthResult[] = []
  const flow = createNativeAuthFlow(
    async () => true,
    (e) => events.push(e),
  )
  flow.begin()
  flow.cancel()
  flow.cancel()
  assert.equal(events.length, 1)
  assert.equal(events[0].status, 'cancelled')
  flow.begin()
  await flow.handleUrl(NATIVE_AUTH_REDIRECT + '?code=fixture-code')
  flow.cancel()
  assert.equal(events.at(-1)!.status, 'success')
  assert.equal(events.length, 2)
})
test('concurrent callback/resume cannot exchange twice or cancel an exchange', async () => {
  let release!: () => void
  const gate = new Promise<void>((r) => {
    release = r
  })
  const events: NativeAuthResult[] = []
  let calls = 0
  const flow = createNativeAuthFlow(
    async () => {
      calls++
      await gate
      return true
    },
    (e) => events.push(e),
  )
  flow.begin()
  const url = NATIVE_AUTH_REDIRECT + '?code=fixture-code'
  const pending = flow.handleUrl(url)
  await flow.handleUrl(url)
  flow.cancel()
  assert.equal(calls, 1)
  assert.equal(events.length, 0)
  release()
  await pending
  assert.deepEqual(events, [{ status: 'success' }])
})
test('failed/cancelled OAuth exposes a generic error without code or raw URL', async () => {
  for (const throws of [true, false]) {
    const events: NativeAuthResult[] = []
    const flow = createNativeAuthFlow(
      async () => {
        if (throws) throw new Error('secret-fixture-url')
        return false
      },
      (e) => events.push(e),
    )
    await flow.handleUrl(NATIVE_AUTH_REDIRECT + '?code=secret-fixture-code')
    assert.equal(events[0].status, 'error')
    assert.equal(JSON.stringify(events).includes('secret-fixture'), false)
  }
})
test('Android origin preflight is allowed but still requires authentication for POST', async () => {
  const handler = createFoodDraftHandler({ env: () => undefined, log: () => {} })
  const origin = 'https://localhost'
  const preflight = await handler(
    new Request('https://fixture.test', { method: 'OPTIONS', headers: { Origin: origin } }),
  )
  assert.equal(preflight.status, 204)
  assert.equal(preflight.headers.get('Access-Control-Allow-Origin'), origin)
  assert.equal(
    (
      await handler(
        new Request('https://fixture.test', { method: 'POST', headers: { Origin: origin } }),
      )
    ).status,
    401,
  )
  assert.equal(
    (
      await handler(
        new Request('https://fixture.test', {
          method: 'OPTIONS',
          headers: { Origin: 'https://evil.test' },
        }),
      )
    ).status,
    403,
  )
})

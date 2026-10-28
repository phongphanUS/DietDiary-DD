import assert from 'node:assert/strict'
import test from 'node:test'
import type { SupabaseClient } from '@supabase/supabase-js'
import {
  initializeDesktopAuth,
  openDesktopGoogleLogin,
  isDesktopApp,
  type DesktopBridge,
} from '../src/platform/desktop.ts'
import { NATIVE_AUTH_EVENT, NATIVE_AUTH_REDIRECT } from '../src/domain/native-auth.ts'

test('Windows adapter initializes once, exchanges cold/warm callbacks, retries and releases cancelled browser login', async (context) => {
  context.mock.timers.enable({ apis: ['setTimeout'] })
  const previousWindow = Object.getOwnPropertyDescriptor(globalThis, 'window')
  let receive: (url: string) => void = () => {}
  const events: CustomEvent[] = [],
    exchanges: string[] = [],
    requests: unknown[] = []
  let listeners = 0,
    launches = 0,
    failLaunch = false,
    failExchange = false
  const bridge: DesktopBridge = {
    platform: 'windows',
    onAuthCallback(callback) {
      receive = callback
      listeners++
      return () => {}
    },
    async openGoogleLogin() {
      launches++
      if (failLaunch) throw new Error('private provider detail')
    },
  }
  Object.defineProperty(globalThis, 'window', {
    configurable: true,
    value: {
      dietdiaryDesktop: bridge,
      dispatchEvent(event: CustomEvent) {
        events.push(event)
        return true
      },
    },
  })
  const client = {
    auth: {
      async exchangeCodeForSession(code: string) {
        exchanges.push(code)
        return failExchange
          ? { data: {}, error: new Error('private callback failure') }
          : { data: { session: {} }, error: null }
      },
      async signInWithOAuth(options: unknown) {
        requests.push(options)
        return { data: { url: 'https://example.supabase.co/auth/v1/authorize' }, error: null }
      },
    },
  } as unknown as SupabaseClient
  const settle = async () => {
    await Promise.resolve()
    await Promise.resolve()
    await Promise.resolve()
  }
  try {
    assert.equal(isDesktopApp(), true)
    await initializeDesktopAuth(client)
    await initializeDesktopAuth(client)
    assert.equal(listeners, 1)
    receive(NATIVE_AUTH_REDIRECT + '?code=cold-fixture')
    await settle()
    assert.equal(events.at(-1)?.type, NATIVE_AUTH_EVENT)
    assert.equal(events.at(-1)?.detail.status, 'success')
    await openDesktopGoogleLogin(client)
    assert.deepEqual(requests[0], {
      provider: 'google',
      options: { redirectTo: NATIVE_AUTH_REDIRECT, skipBrowserRedirect: true },
    })
    receive(NATIVE_AUTH_REDIRECT + '?code=warm-fixture')
    await settle()
    receive(NATIVE_AUTH_REDIRECT + '?code=warm-fixture')
    await settle()
    assert.deepEqual(exchanges, ['cold-fixture', 'warm-fixture'])
    const count = events.length
    context.mock.timers.tick(180001)
    assert.equal(events.length, count, 'successful login clears its cancellation timer')
    await openDesktopGoogleLogin(client)
    context.mock.timers.tick(180001)
    assert.equal(events.at(-1)?.detail.status, 'cancelled')
    failLaunch = true
    await assert.rejects(openDesktopGoogleLogin(client), /Không mở được trình duyệt/)
    failLaunch = false
    failExchange = true
    await openDesktopGoogleLogin(client)
    receive(NATIVE_AUTH_REDIRECT + '?code=failed-fixture')
    await settle()
    assert.equal(events.at(-1)?.detail.status, 'error')
    assert.equal(JSON.stringify(events.map((event) => event.detail)).includes('private'), false)
    assert.equal(launches, 4)
  } finally {
    context.mock.timers.reset()
    if (previousWindow) Object.defineProperty(globalThis, 'window', previousWindow)
    else Reflect.deleteProperty(globalThis, 'window')
  }
})

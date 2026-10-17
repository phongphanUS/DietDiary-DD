import { Capacitor } from '@capacitor/core'
import type { SupabaseClient } from '@supabase/supabase-js'
import {
  createNativeAuthFlow,
  NATIVE_AUTH_EVENT,
  NATIVE_BACK_EVENT,
  NATIVE_AUTH_REDIRECT,
} from '../domain/native-auth.ts'

export const isNativeApp = () => Capacitor.isNativePlatform()
let setup: Promise<void> | undefined
let flow: ReturnType<typeof createNativeAuthFlow> | undefined

export function initializeNativeAuth(client: SupabaseClient): Promise<void> {
  if (!isNativeApp()) return Promise.resolve()
  setup ??= (async () => {
    const [{ App }, { Browser }] = await Promise.all([
      import('@capacitor/app'),
      import('@capacitor/browser'),
    ])
    flow = createNativeAuthFlow(
      async (code) => {
        const { data, error } = await client.auth.exchangeCodeForSession(code)
        return !error && Boolean(data.session)
      },
      (result) => {
        window.dispatchEvent(new CustomEvent(NATIVE_AUTH_EVENT, { detail: result }))
        if (result.status !== 'cancelled') void Browser.close().catch(() => {})
      },
    )
    await App.addListener('appUrlOpen', ({ url }) => {
      void flow!.handleUrl(url)
    })
    await Browser.addListener('browserFinished', () => flow!.cancel())
    await App.addListener('appStateChange', ({ isActive }) => {
      if (isActive) {
        void client.auth.startAutoRefresh()
        // Let appUrlOpen arrive before classifying a return as cancellation.
        setTimeout(() => flow!.cancel(), 1000)
      } else void client.auth.stopAutoRefresh()
    })
    await App.addListener('backButton', () => {
      const event = new Event(NATIVE_BACK_EVENT, { cancelable: true })
      window.dispatchEvent(event)
      if (!event.defaultPrevented) void App.minimizeApp()
    })
    const launch = await App.getLaunchUrl()
    if (launch?.url) await flow.handleUrl(launch.url)
  })()
  return setup
}

export async function openNativeGoogleLogin(client: SupabaseClient) {
  await initializeNativeAuth(client)
  const { data, error } = await client.auth.signInWithOAuth({
    provider: 'google',
    options: { redirectTo: NATIVE_AUTH_REDIRECT, skipBrowserRedirect: true },
  })
  if (error || !data.url)
    throw new Error('Không bắt đầu được Google login. Kiểm tra cấu hình OAuth.')
  const { Browser } = await import('@capacitor/browser')
  flow!.begin()
  try {
    await Browser.open({ url: data.url })
  } catch {
    flow!.cancel()
    throw new Error('Không mở được trình duyệt đăng nhập.')
  }
}

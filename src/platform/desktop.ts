import type { SupabaseClient } from '@supabase/supabase-js'
import {
  createNativeAuthFlow,
  NATIVE_AUTH_EVENT,
  NATIVE_AUTH_REDIRECT,
} from '../domain/native-auth.ts'

export interface DesktopBridge {
  platform: 'windows'
  updateStatus?(): Promise<import('./updates.ts').UpdateInfo>
  checkUpdate?(): Promise<import('./updates.ts').UpdateInfo>
  downloadUpdate?(): Promise<import('./updates.ts').UpdateInfo>
  installUpdate?(): Promise<import('./updates.ts').UpdateInfo>
  openGoogleLogin(url: string): Promise<void>
  onAuthCallback(callback: (url: string) => void): () => void
}
declare global {
  interface Window {
    dietdiaryDesktop?: DesktopBridge
  }
}
export const isDesktopApp = () =>
  typeof window !== 'undefined' && window.dietdiaryDesktop?.platform === 'windows'

let setup: Promise<void> | undefined
let flow: ReturnType<typeof createNativeAuthFlow> | undefined
let loginTimeout: ReturnType<typeof setTimeout> | undefined

export function initializeDesktopAuth(client: SupabaseClient): Promise<void> {
  if (!isDesktopApp()) return Promise.resolve()
  setup ??= Promise.resolve().then(() => {
    flow = createNativeAuthFlow(
      async (code) => {
        const { data, error } = await client.auth.exchangeCodeForSession(code)
        return !error && Boolean(data.session)
      },
      (result) => {
        clearTimeout(loginTimeout)
        window.dispatchEvent(new CustomEvent(NATIVE_AUTH_EVENT, { detail: result }))
      },
    )
    window.dietdiaryDesktop!.onAuthCallback((url) => {
      void flow!.handleUrl(url)
    })
  })
  return setup
}

export async function openDesktopGoogleLogin(client: SupabaseClient) {
  await initializeDesktopAuth(client)
  const { data, error } = await client.auth.signInWithOAuth({
    provider: 'google',
    options: { redirectTo: NATIVE_AUTH_REDIRECT, skipBrowserRedirect: true },
  })
  if (error || !data.url) throw new Error('Không bắt đầu được Google login. Hãy thử lại.')
  clearTimeout(loginTimeout)
  flow!.begin()
  loginTimeout = setTimeout(() => flow!.cancel(), 180000)
  try {
    await window.dietdiaryDesktop!.openGoogleLogin(data.url)
  } catch {
    clearTimeout(loginTimeout)
    flow!.cancel()
    throw new Error('Không mở được trình duyệt đăng nhập.')
  }
}

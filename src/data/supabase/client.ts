import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { isNativeApp, openNativeGoogleLogin } from '../../platform/native.ts'
import { isDesktopApp, openDesktopGoogleLogin } from '../../platform/desktop.ts'

let client: SupabaseClient | undefined

// Missing config must never silently redirect an online operation into localStorage.
export function getSupabase(): SupabaseClient {
  const url = import.meta.env.VITE_SUPABASE_URL?.trim()
  const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY?.trim()
  if (!url || !key) throw new Error('Chưa cấu hình project Supabase trong .env.local.')
  if (!url.startsWith('https://') || !key.startsWith('sb_publishable_')) {
    throw new Error('Dùng URL HTTPS và Publishable key của project Supabase.')
  }
  client ??= createClient(url, key, {
    auth: {
      flowType: 'pkce',
      persistSession: true,
      detectSessionInUrl: !isNativeApp() && !isDesktopApp(),
    },
    global: {
      fetch: (input, init) =>
        fetch(input, { ...init, signal: init?.signal ?? AbortSignal.timeout(20000) }),
    },
  })
  return client
}

export async function signInWithGoogle() {
  if (isDesktopApp()) return openDesktopGoogleLogin(getSupabase())
  if (isNativeApp()) return openNativeGoogleLogin(getSupabase())
  const { error } = await getSupabase().auth.signInWithOAuth({
    provider: 'google',
    options: { redirectTo: `${window.location.origin}/` },
  })
  if (error) throw new Error('Không bắt đầu được Google login. Kiểm tra cấu hình OAuth.')
}

export async function signOut() {
  const { error } = await getSupabase().auth.signOut({ scope: 'local' })
  if (error) throw new Error('Chưa đăng xuất được. Hãy thử lại.')
}

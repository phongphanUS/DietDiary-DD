export const NATIVE_AUTH_REDIRECT = 'com.dietdiary.app://auth/callback'
export const NATIVE_AUTH_EVENT = 'dietdiary:native-auth'
export const NATIVE_BACK_EVENT = 'dietdiary:native-back'
export type NativeAuthResult = { status: 'success' | 'error' | 'cancelled'; message?: string }

export function parseNativeCallback(value: string): { code?: string; error?: true } | null {
  let url: URL
  try {
    url = new URL(value)
  } catch {
    return null
  }
  const target = new URL(NATIVE_AUTH_REDIRECT)
  if (
    url.protocol !== target.protocol ||
    url.host !== target.host ||
    url.pathname !== target.pathname ||
    url.username ||
    url.password ||
    url.hash
  )
    return null
  if (url.searchParams.has('error')) return { error: true }
  const codes = url.searchParams.getAll('code')
  if (codes.length !== 1 || !codes[0] || codes[0].length > 2048 || /\s/.test(codes[0]))
    return { error: true }
  return { code: codes[0] }
}

// PKCE verification remains in Supabase. Never accept access/refresh tokens
// from arbitrary links, and never log callback URLs or authorization codes.
export function createNativeAuthFlow(
  exchange: (code: string) => Promise<boolean>,
  notify: (result: NativeAuthResult) => void,
) {
  let pending = false,
    exchanging = false
  const seen = new Set<string>()
  return {
    begin() {
      pending = true
    },
    cancel() {
      if (!pending || exchanging) return
      pending = false
      notify({ status: 'cancelled', message: 'Đăng nhập chưa hoàn tất. Bạn có thể thử lại.' })
    },
    async handleUrl(url: string) {
      const callback = parseNativeCallback(url)
      if (!callback) return false
      if (exchanging) return true
      if (callback.error || !callback.code) {
        pending = false
        notify({ status: 'error', message: 'Google chưa hoàn tất đăng nhập. Hãy thử lại.' })
        return true
      }
      if (seen.has(callback.code)) return true
      seen.add(callback.code)
      if (seen.size > 16) seen.delete(seen.values().next().value!)
      exchanging = true
      pending = false
      try {
        if (!(await exchange(callback.code))) throw new Error('Exchange failed')
        notify({ status: 'success' })
      } catch {
        notify({ status: 'error', message: 'Chưa hoàn tất phiên đăng nhập. Hãy thử lại.' })
      } finally {
        exchanging = false
      }
      return true
    },
  }
}

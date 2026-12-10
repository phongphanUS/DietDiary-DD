import { lazy, Suspense, useEffect, useState } from 'react'
import type { SupabaseClient } from '@supabase/supabase-js'
import { Leaf, LogIn, LogOut, RefreshCw, ShieldCheck } from 'lucide-react'
import { getSupabase, signInWithGoogle, signOut } from './data/supabase/client.ts'
import { GoogleAccountError, openRepository } from './data/supabase/repository.ts'
import { createOnlineStore } from './data/supabase/online-store.ts'
import { createPhotoStorage, type PhotoStorage } from './data/supabase/photos.ts'
import { createFoodDraftApi } from './data/supabase/food-draft.ts'
import { initializeNativeAuth } from './platform/native.ts'
import { initializeDesktopAuth } from './platform/desktop.ts'
import { createLabelScanner } from './data/supabase/nutrition-label.ts'
import { NATIVE_AUTH_EVENT, type NativeAuthResult } from './domain/native-auth.ts'
import { updatesSupported } from './platform/updates.ts'
import UpdatePanel from './components/UpdatePanel.tsx'
const App = lazy(() => import('./App.tsx'))

type Store = ReturnType<typeof createOnlineStore>
type View = {
  phase: 'loading' | 'ready' | 'error' | 'google-account'
  store?: Store
  photos?: PhotoStorage
  account?: { name: string; email: string }
  message?: string
}

function AuthShell({ children }: { children: React.ReactNode }) {
  return (
    <main className="auth-page">
      <section className="panel auth-card">
        <div className="auth-brand">
          <span className="brand-symbol">
            <Leaf size={28} />
          </span>
          <strong>DietDiary</strong>
        </div>
        {children}
      </section>
    </main>
  )
}

function SignedIn({ client }: { client: SupabaseClient }) {
  const [view, setView] = useState<View>({ phase: 'loading' })
  const [attempt, setAttempt] = useState(0)
  const [actionError, setActionError] = useState('')
  useEffect(() => {
    let active = true
    void (async () => {
      const { data, error } = await client.auth.getUser()
      if (error || !data.user) throw new Error('Phiên đăng nhập chưa hợp lệ. Hãy đăng nhập lại.')
      try {
        const repo = await openRepository(client)
        const initial = await repo.load()
        const metadata = data.user.user_metadata
        // Display only. Authorization remains in database, never based on metadata.
        const googleName = [metadata.full_name, metadata.name].find(
          (value): value is string => typeof value === 'string' && value.trim().length > 0,
        )
        const email = data.user.email ?? ''
        if (active)
          setView({
            phase: 'ready',
            store: createOnlineStore(repo, initial),
            photos: createPhotoStorage(client, repo.userId),
            account: { name: googleName?.trim() || email || 'Tài khoản Google', email },
          })
      } catch (error) {
        if (!active) return
        if (error instanceof GoogleAccountError) {
          setView({ phase: 'google-account' })
        } else
          setView({
            phase: 'error',
            message: error instanceof Error ? error.message : 'Chưa tải được dữ liệu.',
          })
      }
    })().catch((error) => {
      if (active)
        setView({
          phase: 'error',
          message: error instanceof Error ? error.message : 'Không kiểm tra được phiên đăng nhập.',
        })
    })
    return () => {
      active = false
    }
  }, [client, attempt])
  function refresh() {
    setView({ phase: 'loading' })
    setAttempt((x) => x + 1)
  }
  async function logout() {
    setActionError('')
    try {
      await signOut()
    } catch (error) {
      setActionError(error instanceof Error ? error.message : 'Chưa đăng xuất được.')
    }
  }
  if (view.phase === 'ready' && view.store && view.account && view.photos) {
    return (
      <>
        <Suspense
          fallback={
            <AuthShell>
              <p role="status">Đang mở giao diện…</p>
            </AuthShell>
          }
        >
          <App
            key={attempt}
            online={{
              account: view.account,
              initialState: view.store.state(),
              save: view.store.save,
              refresh,
              logout,
              photos: view.photos,
              addEntries: view.store.addEntries,
              hasPrivateCatalog: view.store.hasPrivateCatalog,
              searchCatalog: view.store.searchCatalog,
              getCatalogFood: view.store.getCatalogFood,
              saveCatalog: view.store.saveCatalog,
              analyzeFoodDraft: createFoodDraftApi(client),
              scanLabel: createLabelScanner(client),
            }}
          />
        </Suspense>
        {actionError && (
          <div className="save-error" role="alert">
            {actionError}
          </div>
        )}
      </>
    )
  }
  return (
    <AuthShell>
      {view.phase === 'loading' ? (
        <>
          <h1>Đang mở nhật ký…</h1>
          <p role="status">Kiểm tra tài khoản và tải dữ liệu của bạn.</p>
        </>
      ) : view.phase === 'google-account' ? (
        <>
          <ShieldCheck className="auth-symbol" size={32} />
          <h1>Cần đăng nhập Google</h1>
          <p>Đăng xuất rồi đăng nhập bằng Google để mở nhật ký.</p>
        </>
      ) : (
        <>
          <h1>Chưa mở được nhật ký</h1>
          <p role="alert">{view.message}</p>
        </>
      )}
      {actionError && (
        <p className="notice" role="alert">
          {actionError}
        </p>
      )}
      {view.phase !== 'loading' && (
        <button className="button primary full" onClick={refresh}>
          <RefreshCw size={18} />
          Kiểm tra lại
        </button>
      )}
      <button className="button secondary full" onClick={logout}>
        <LogOut size={18} />
        Đăng xuất
      </button>
    </AuthShell>
  )
}

function AuthGate({ client }: { client: SupabaseClient }) {
  const [uid, setUid] = useState<string | null | undefined>(undefined)
  const [error, setError] = useState(() =>
    new URLSearchParams(window.location.search).has('error')
      ? 'Google chưa hoàn tất đăng nhập. Kiểm tra cấu hình OAuth và thử lại.'
      : '',
  )
  const [busy, setBusy] = useState(false)
  useEffect(() => {
    // Keep callback synchronous: SDK auth events run while its lock is held.
    const { data } = client.auth.onAuthStateChange((_event, session) =>
      setUid(session?.user.id ?? null),
    )
    const nativeResult = (event: Event) => {
      const result = (event as CustomEvent<NativeAuthResult>).detail
      setBusy(false)
      setError(result.message ?? '')
    }
    window.addEventListener(NATIVE_AUTH_EVENT, nativeResult)
    void Promise.all([initializeNativeAuth(client), initializeDesktopAuth(client)]).catch(() => {
      setBusy(false)
      setError('Chưa khởi tạo được đăng nhập. Đóng và mở lại app.')
    })
    return () => {
      data.subscription.unsubscribe()
      window.removeEventListener(NATIVE_AUTH_EVENT, nativeResult)
    }
  }, [client])
  async function login() {
    setBusy(true)
    setError('')
    try {
      await signInWithGoogle()
    } catch (error) {
      setError(error instanceof Error ? error.message : 'Chưa đăng nhập được.')
      setBusy(false)
    }
  }
  if (uid) return <SignedIn key={uid} client={client} />
  return (
    <AuthShell>
      <h1>Nhật ký ăn uống</h1>
      <p>Đăng nhập để xem nhật ký, thư viện món và mục tiêu trên các thiết bị.</p>
      {error && (
        <p className="notice" role="alert">
          {error}
        </p>
      )}
      <button className="button primary full" disabled={uid === undefined || busy} onClick={login}>
        <LogIn size={19} />
        {uid === undefined
          ? 'Đang kiểm tra phiên…'
          : busy
            ? 'Đang mở Google…'
            : 'Đăng nhập bằng Google'}
      </button>
      <a className="auth-demo" href="/?demo=1">
        Mở bản demo
      </a>
      {updatesSupported() && (
        <details className="auth-updates">
          <summary>Cập nhật ứng dụng</summary>
          <UpdatePanel autoCheck={false} showHeading={false} />
        </details>
      )}
    </AuthShell>
  )
}

export default function Root() {
  const [config] = useState(() => {
    if (new URLSearchParams(window.location.search).get('demo') === '1') return { demo: true }
    try {
      return { client: getSupabase() }
    } catch (error) {
      return { error: error instanceof Error ? error.message : 'Chưa cấu hình Supabase.' }
    }
  })
  if (config.demo)
    return (
      <Suspense
        fallback={
          <AuthShell>
            <p role="status">Đang mở demo…</p>
          </AuthShell>
        }
      >
        <App />
      </Suspense>
    )
  if (config.client) return <AuthGate client={config.client} />
  return (
    <AuthShell>
      <h1>Chưa cấu hình kết nối.</h1>
      <p role="alert">{config.error}</p>
      <a className="auth-demo" href="/?demo=1">
        Mở demo local
      </a>
    </AuthShell>
  )
}

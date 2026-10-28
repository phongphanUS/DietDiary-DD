import assert from 'node:assert/strict'
import test from 'node:test'
import { createRequire } from 'node:module'
import path from 'node:path'
import { speechAvailabilityMessage } from '../src/domain/speech-availability.ts'
import { createClient } from '@supabase/supabase-js'

const require = createRequire(import.meta.url)
const {
  assetPath,
  isAppUrl,
  isOAuthUrl,
  isAuthCallback,
  isReferenceUrl,
  isTrustedSender,
  contentSecurityPolicy,
} = require('../desktop/security.cjs')
const api = 'https://example.supabase.co'
const callback = 'com.dietdiary.app://auth/callback'
const authorize = `${api}/auth/v1/authorize?provider=google&redirect_to=${encodeURIComponent(callback)}&code_challenge=${'a'.repeat(43)}&code_challenge_method=s256`

test('Real Supabase SDK generates a Google URL accepted by Windows validation without calling the network', async () => {
  const storage = new Map<string, string>()
  const client = createClient(api, 'sb_publishable_fixture', {
    auth: {
      flowType: 'pkce',
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
      storage: {
        getItem: (key) => storage.get(key) ?? null,
        setItem: (key, value) => {
          storage.set(key, value)
        },
        removeItem: (key) => {
          storage.delete(key)
        },
      },
    },
    global: {
      fetch: async () => {
        throw new Error('This test must not call the network')
      },
    },
  })
  const { data, error } = await client.auth.signInWithOAuth({
    provider: 'google',
    options: { redirectTo: callback, skipBrowserRedirect: true },
  })
  assert.equal(error, null)
  assert.equal(isOAuthUrl(data.url, api), true)
})

test('Windows serves only known build assets and cannot escape its asset directory', () => {
  const root = path.resolve('fixture-dist')
  assert.equal(assetPath('https://localhost/', root), path.join(root, 'index.html'))
  assert.equal(
    assetPath('https://localhost/assets/index-Ab_c1.js', root),
    path.join(root, 'assets/index-Ab_c1.js'),
  )
  for (const url of [
    'https://evil.test/index.html',
    'https://localhost:5173/',
    'file:///index.html',
    'https://user@localhost/',
    'https://localhost/.env.local',
    'https://localhost/assets/../../desktop/main.cjs',
    'https://localhost/assets/%2e%2e%5c.env',
    'https://localhost/assets/x.js:secret',
    'https://localhost/assets/%00.js',
    'https://localhost/%ZZ',
    'https://localhost/artifacts/ai-debug.jsonl',
    'https://localhost/assets/index.js.map',
  ]) {
    assert.equal(assetPath(url, root), null, url)
  }
})
test('Windows browser launch accepts only the configured Supabase Google PKCE URL', () => {
  assert.equal(isOAuthUrl(authorize, api), true)
  for (const url of [
    authorize.replace(api, 'https://evil.test'),
    authorize.replace('/authorize', '/logout'),
    authorize.replace('google', 'github'),
    authorize.replace('s256', 'plain'),
    authorize.replace('code_challenge=', 'other='),
    authorize + '&provider=google',
    authorize + '#token=x',
    authorize.replace('https://', 'http://'),
    authorize.replace('https://', 'https://user@'),
    authorize.replace(encodeURIComponent(callback), encodeURIComponent('https://evil.test')),
  ]) {
    assert.equal(isOAuthUrl(url, api), false)
  }
  assert.equal(isOAuthUrl(null, api), false)
})
test('Windows callbacks reject foreign paths, tokens, malformed and oversized codes', () => {
  assert.equal(isAuthCallback(callback + '?code=test-code'), true)
  assert.equal(isAuthCallback(callback + '?error=access_denied&error_description=cancelled'), true)
  for (const value of [
    callback,
    callback + '?code=',
    callback + '?code=x&code=y',
    callback + '?code=x%20y',
    callback + '?code=' + 'x'.repeat(2049),
    callback + '?code=x&access_token=y',
    callback + '#access_token=x',
    callback.replace('/callback', '/other') + '?code=x',
    callback.replace('auth/', 'auth:123/') + '?code=x',
    callback.replace('auth/', 'user@auth/') + '?code=x',
    'http://localhost/?code=x',
    null,
    {},
  ])
    assert.equal(isAuthCallback(value), false)
})
test('Windows shell reference links restrict schemes and exact hosts', () => {
  assert.equal(isReferenceUrl('https://pubmed.ncbi.nlm.nih.gov/2305711/'), true)
  for (const url of [
    'file:///C:/Windows/notepad.exe',
    'javascript:alert(1)',
    'https://pubmed.ncbi.nlm.nih.gov.evil.test/',
    'https://user@pubmed.ncbi.nlm.nih.gov/',
    'https://www.pearson.com:444/',
    'https://evil.test/',
  ])
    assert.equal(isReferenceUrl(url), false)
})
test('Windows IPC requires its own webContents and exact main frame', () => {
  const frame = { url: 'https://localhost/' }
  const contents = { mainFrame: frame }
  const window = { isDestroyed: () => false, webContents: contents }
  assert.equal(isTrustedSender({ sender: contents, senderFrame: frame }, window), true)
  assert.equal(
    isTrustedSender({ sender: contents, senderFrame: { url: frame.url } }, window),
    false,
  )
  assert.equal(isTrustedSender({ sender: {}, senderFrame: frame }, window), false)
  frame.url = 'https://evil.test/'
  assert.equal(isTrustedSender({ sender: contents, senderFrame: frame }, window), false)
  assert.equal(isAppUrl('https://localhost.evil.test/'), false)
})
test('Windows CSP restricts scripts, connections, frames and embedded objects', () => {
  const csp = contentSecurityPolicy(api)
  assert.match(csp, /script-src 'self';/)
  assert.match(csp, /connect-src 'self' https:\/\/example.supabase.co;/)
  assert.match(csp, /frame-src 'none'/)
  assert.match(csp, /object-src 'none'/)
  assert.equal(csp.includes('unsafe-eval'), false)
  assert.throws(() => contentSecurityPolicy('https://evil.test; unsafe-eval'))
})
test('Windows voice explicitly reports unsupported rather than attempting Android bridge', () => {
  assert.match(speechAvailabilityMessage({ available: false, reason: 'desktop' }, false), /Windows/)
})

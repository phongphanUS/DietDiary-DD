const path = require('node:path')

const APP_ORIGIN = 'https://localhost'
const AUTH_REDIRECT = 'com.dietdiary.app://auth/callback'

function parseUrl(value) {
  if (typeof value !== 'string' || value.length > 8192 || /[\u0000-\u0020]/.test(value)) return null
  try {
    const url = new URL(value)
    return url.username || url.password ? null : url
  } catch {
    return null
  }
}

function isAppUrl(value) {
  const url = parseUrl(value)
  return Boolean(url && url.origin === APP_ORIGIN)
}

// Only serve generated assets; never turn a URL into unrestricted file access.
function assetPath(value, root) {
  const url = parseUrl(value)
  if (!url || url.origin !== APP_ORIGIN) return null
  let relative
  try {
    relative = decodeURIComponent(url.pathname).slice(1)
  } catch {
    return null
  }
  if (!relative) relative = 'index.html'
  if (
    !/^(index\.html|favicon\.svg|assets\/[a-zA-Z0-9_-]+\.(js|css|woff2?|png|jpe?g|svg|webp))$/.test(
      relative,
    )
  )
    return null
  const target = path.resolve(root, relative)
  const within = path.relative(root, target)
  return within && !within.startsWith('..') && !path.isAbsolute(within) ? target : null
}

function isOAuthUrl(value, supabaseOrigin) {
  const url = parseUrl(value)
  if (
    !url ||
    url.origin !== supabaseOrigin ||
    url.protocol !== 'https:' ||
    url.hash ||
    url.pathname !== '/auth/v1/authorize'
  )
    return false
  const params = url.searchParams
  for (const key of ['provider', 'redirect_to', 'code_challenge', 'code_challenge_method']) {
    if (params.getAll(key).length !== 1) return false
  }
  return (
    params.get('provider') === 'google' &&
    params.get('redirect_to') === AUTH_REDIRECT &&
    params.get('code_challenge_method') === 's256' &&
    /^[a-zA-Z0-9_-]{43}$/.test(params.get('code_challenge') ?? '')
  )
}

function isAuthCallback(value) {
  const url = parseUrl(value)
  if (
    !url ||
    url.protocol !== 'com.dietdiary.app:' ||
    url.host !== 'auth' ||
    url.pathname !== '/callback' ||
    url.hash
  )
    return false
  // Do not transport access/refresh tokens, including mixed token/code URLs.
  if (
    [...url.searchParams.keys()].some(
      (key) => !['code', 'error', 'error_code', 'error_description'].includes(key),
    )
  )
    return false
  if (url.searchParams.has('error')) return url.searchParams.getAll('error').length === 1
  const codes = url.searchParams.getAll('code')
  return codes.length === 1 && Boolean(codes[0]) && codes[0].length <= 2048 && !/\s/.test(codes[0])
}

function isReferenceUrl(value) {
  const url = parseUrl(value)
  return Boolean(
    url &&
      url.protocol === 'https:' &&
      !url.port &&
      ['pubmed.ncbi.nlm.nih.gov', 'www.pearson.com'].includes(url.hostname),
  )
}

function isTrustedSender(event, window) {
  return Boolean(
    window &&
      !window.isDestroyed() &&
      event.sender === window.webContents &&
      event.senderFrame === window.webContents.mainFrame &&
      isAppUrl(event.senderFrame?.url),
  )
}

function contentSecurityPolicy(supabaseOrigin) {
  if (parseUrl(supabaseOrigin)?.origin !== supabaseOrigin || !supabaseOrigin.startsWith('https://'))
    throw new Error('Invalid API origin')
  return `default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' blob: data:; font-src 'self'; connect-src 'self' ${supabaseOrigin}; object-src 'none'; frame-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'`
}

module.exports = {
  APP_ORIGIN,
  AUTH_REDIRECT,
  assetPath,
  isAppUrl,
  isOAuthUrl,
  isAuthCallback,
  isReferenceUrl,
  isTrustedSender,
  contentSecurityPolicy,
}

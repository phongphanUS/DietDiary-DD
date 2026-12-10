const { app, BrowserWindow, Menu, ipcMain, net, session, shell, dialog } = require('electron')
const { readFile } = require('node:fs/promises')
const path = require('node:path')
const {
  APP_ORIGIN,
  assetPath,
  isAppUrl,
  isOAuthUrl,
  isAuthCallback,
  isReferenceUrl,
  isTrustedSender,
  contentSecurityPolicy,
} = require('./security.cjs')
const { supabaseOrigin } = require('./runtime-config.json')
const { createUpdater } = require('./updater.cjs')
const updateConfig = require('./update-config.json')

// Packaged assets only; no Vite server, local TCP listener or TLS exception.
const assetsRoot = path.join(__dirname, '..', 'dist')
const scheme = 'com.dietdiary.app'
let window
let authReady = false
let pendingCallback

function deliverCallback(args) {
  const callback = args.find(isAuthCallback)
  if (!callback) return
  pendingCallback = callback
  if (window && !window.isDestroyed()) {
    if (window.isMinimized()) window.restore()
    window.show()
    window.focus()
  }
  flushCallback()
}
function flushCallback() {
  if (authReady && pendingCallback && window && !window.isDestroyed()) {
    window.webContents.send('dietdiary:auth', pendingCallback)
    pendingCallback = undefined
  }
}

if (!app.requestSingleInstanceLock()) app.quit()
else {
  app.on('second-instance', (_event, args) => deliverCallback(args))
  app.on('open-url', (event, url) => {
    event.preventDefault()
    deliverCallback([url])
  })
  app.on('window-all-closed', () => app.quit())
  app
    .whenReady()
    .then(async () => {
      if (app.isPackaged) app.setAsDefaultProtocolClient(scheme)
      app.setAppUserModelId('com.dietdiary.windows')
      Menu.setApplicationMenu(null)
      const ses = session.defaultSession
      ses.setPermissionRequestHandler((_contents, _permission, callback) => callback(false))
      ses.setPermissionCheckHandler(() => false)
      ses.on('will-download', (event) => event.preventDefault())
      const csp = contentSecurityPolicy(supabaseOrigin)
      await ses.protocol.handle('https', async (request) => {
        const url = new URL(request.url)
        if (url.origin === supabaseOrigin && !url.username && !url.password) {
          // Keep normal HTTPS certificate and CORS checks on the API connection.
          return net.fetch(request, { bypassCustomProtocolHandlers: true })
        }
        const target = assetPath(request.url, assetsRoot)
        if (!target || !['GET', 'HEAD'].includes(request.method))
          return new Response(null, { status: 404 })
        try {
          const body = await readFile(target)
          const types = {
            '.html': 'text/html; charset=utf-8',
            '.js': 'text/javascript',
            '.css': 'text/css',
            '.svg': 'image/svg+xml',
            '.png': 'image/png',
            '.jpg': 'image/jpeg',
            '.jpeg': 'image/jpeg',
            '.webp': 'image/webp',
            '.woff': 'font/woff',
            '.woff2': 'font/woff2',
          }
          return new Response(request.method === 'HEAD' ? null : body, {
            headers: {
              'Content-Type': types[path.extname(target)] ?? 'application/octet-stream',
              'Content-Security-Policy': csp,
              'X-Content-Type-Options': 'nosniff',
              'Cache-Control': 'no-store',
            },
          })
        } catch {
          return new Response(null, { status: 404 })
        }
      })
      window = new BrowserWindow({
        title: 'DietDiary',
        width: 1200,
        height: 850,
        minWidth: 400,
        minHeight: 600,
        backgroundColor: '#000000',
        show: false,
        autoHideMenuBar: true,
        icon: path.join(__dirname, 'icon.ico'),
        webPreferences: {
          preload: path.join(__dirname, 'preload.cjs'),
          nodeIntegration: false,
          contextIsolation: true,
          sandbox: true,
          webSecurity: true,
          webviewTag: false,
          allowRunningInsecureContent: false,
        },
      })
      window.webContents.on('will-attach-webview', (event) => event.preventDefault())
      window.webContents.on('will-navigate', (event, url) => {
        if (!isAppUrl(url)) event.preventDefault()
      })
      window.webContents.on('will-redirect', (event, url) => {
        if (!isAppUrl(url)) event.preventDefault()
      })
      window.webContents.setWindowOpenHandler(({ url }) => {
        if (isReferenceUrl(url)) void shell.openExternal(url).catch(() => {})
        return { action: 'deny' }
      })
      window.webContents.on('did-start-navigation', (_event, _url, inPlace, mainFrame) => {
        if (mainFrame && !inPlace) authReady = false
      })
      window.webContents.on('render-process-gone', () => {
        dialog.showErrorBox('DietDiary', 'Giao diện đã dừng. Hãy đóng và mở lại DietDiary.')
      })
      ipcMain.handle('dietdiary:login', async (event, url) => {
        if (!isTrustedSender(event, window) || !isOAuthUrl(url, supabaseOrigin))
          throw new Error('Không mở được đăng nhập.')
        await shell.openExternal(url)
      })
      ipcMain.handle('dietdiary:auth-ready', (event) => {
        if (!isTrustedSender(event, window)) throw new Error('Không kết nối được đăng nhập.')
        authReady = true
        flushCallback()
      })
      const updater = createUpdater({
        app,
        config: updateConfig,
        fetch: (url, options) => net.fetch(url, { ...options, bypassCustomProtocolHandlers: true }),
      })
      for (const action of ['status', 'check', 'download', 'install']) {
        ipcMain.handle('dietdiary:update-' + action, async (event) => {
          if (!isTrustedSender(event, window)) throw new Error('Không kết nối được cập nhật.')
          try {
            return await updater[action]()
          } catch {
            throw new Error('Chưa cập nhật được. Kiểm tra mạng hoặc bản phát hành rồi thử lại.')
          }
        })
      }
      window.once('ready-to-show', () => window.show())
      await window.loadURL(APP_ORIGIN + '/')
      deliverCallback(process.argv)
    })
    .catch(() => {
      dialog.showErrorBox('DietDiary', 'Chưa mở được ứng dụng. Thử cài lại DietDiary.')
      app.quit()
    })
}

// Developer-only harness; deliberately excluded from the shipped application.
// An isolated empty profile prevents touching the user's login/diary.
const { app, BrowserWindow, dialog } = require('electron')
const path = require('node:path')
const fs = require('node:fs/promises')
const { existsSync } = require('node:fs')
const assert = require('node:assert/strict')
const root = path.resolve(__dirname, '..')
const packagedRoot = path.join(root, 'artifacts/windows/win-unpacked/resources/app.asar')
const runtimeRoot = existsSync(packagedRoot)
  ? packagedRoot
  : path.join(root, 'artifacts/windows-stage')
const profile = path.join(root, 'artifacts', 'windows-smoke-profile-' + Date.now())
app.setName('DietDiary Windows Smoke')
app.setPath('userData', profile)
app.on('browser-window-created', (_event, win) => {
  win.show = () => {}
})
dialog.showErrorBox = () => {
  console.error('SMOKE: app startup error')
  app.exit(1)
}
const watchdog = setTimeout(() => {
  console.error('SMOKE: timeout')
  app.exit(1)
}, 30000)
require(path.join(runtimeRoot, 'desktop/main.cjs'))
app.whenReady().then(async () => {
  try {
    let win
    for (let i = 0; i < 100; i++) {
      win = BrowserWindow.getAllWindows()[0]
      if (
        win &&
        !win.webContents.isLoadingMainFrame() &&
        win.webContents.getURL() === 'https://localhost/'
      )
        break
      await new Promise((resolve) => setTimeout(resolve, 50))
    }
    assert.ok(win)
    // Inspect only the locally generated UI in this empty test profile.
    let ready
    for (let i = 0; i < 100; i++) {
      ready = await win.webContents.executeJavaScript(`({
        login: document.querySelector('.auth-card h1')?.textContent === 'Nhật ký ăn uống',
        secure: isSecureContext,
        desktop: window.dietdiaryDesktop?.platform,
        node: typeof window.require,
        bridge: Object.keys(window.dietdiaryDesktop ?? {}).sort(),
      })`)
      if (ready.login) break
      await new Promise((resolve) => setTimeout(resolve, 50))
    }
    assert.equal(ready.login, true)
    assert.equal(ready.secure, true)
    assert.equal(ready.desktop, 'windows')
    assert.equal(ready.node, 'undefined')
    assert.deepEqual(ready.bridge, [
      'checkUpdate',
      'downloadUpdate',
      'installUpdate',
      'onAuthCallback',
      'openGoogleLogin',
      'platform',
      'updateStatus',
    ])
    const update = await win.webContents.executeJavaScript('window.dietdiaryDesktop.updateStatus()')
    assert.equal(update.supported, true)
    assert.match(update.currentVersion, /^\d+\.\d+\.\d+/)
    const prefs = win.webContents.getLastWebPreferences()
    assert.equal(prefs.sandbox, true)
    assert.equal(prefs.contextIsolation, true)
    assert.equal(prefs.nodeIntegration, false)
    const result = await win.webContents.executeJavaScript(`(async () => {
      const blocked = await fetch('/.env.local');
      const configBlocked = await fetch('/desktop/runtime-config.json');
      let shellDenied = false;
      try { await window.dietdiaryDesktop.openGoogleLogin('file:///C:/Windows/notepad.exe') }
      catch { shellDenied = true }
      const html = await fetch('/');
      return { blocked: blocked.status, configBlocked: configBlocked.status, shellDenied, csp: html.headers.get('content-security-policy') };
    })()`)
    assert.equal(result.blocked, 404)
    assert.equal(result.configBlocked, 404)
    assert.equal(result.shellDenied, true)
    assert.match(result.csp, /script-src 'self'/)
    const { supabaseOrigin } = require(path.join(runtimeRoot, 'desktop/runtime-config.json'))
    const preflight = await win.webContents.executeJavaScript(`(async () => {
      const response = await fetch(${JSON.stringify(supabaseOrigin + '/functions/v1/food-draft')}, { method: 'OPTIONS' });
      return { status: response.status };
    })()`)
    assert.equal(preflight.status, 204)
    await win.loadURL('https://localhost/?demo=1')
    let demo = false
    for (let i = 0; i < 100; i++) {
      demo = await win.webContents.executeJavaScript(
        `document.body.innerText.includes('Món đã ăn')`,
      )
      if (demo) break
      await new Promise((resolve) => setTimeout(resolve, 50))
    }
    assert.equal(demo, true)
    const report = {
      passed: true,
      packagedAssets: runtimeRoot === packagedRoot,
      loginScreen: ready.login,
      demoLoaded: demo,
      secureOrigin: ready.secure,
      sandbox: prefs.sandbox,
      contextIsolation: prefs.contextIsolation,
      noNodeInRenderer: ready.node === 'undefined',
      assetBoundary: true,
      invalidShellLaunchDenied: result.shellDenied,
      hostedAiPreflight: preflight.status,
      googleLoginVerified: false,
      realAccountCrudVerified: false,
    }
    await fs.writeFile(
      path.join(root, 'artifacts/windows-smoke.json'),
      JSON.stringify(report, null, 2),
    )
    console.log(JSON.stringify(report))
    clearTimeout(watchdog)
    app.exit(0)
  } catch (error) {
    console.error(
      'SMOKE failed:',
      error instanceof assert.AssertionError ? error.message : 'runtime or transport error',
    )
    clearTimeout(watchdog)
    app.exit(1)
  }
})

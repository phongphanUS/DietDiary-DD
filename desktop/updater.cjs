const { mkdir, open, readFile, rm } = require('node:fs/promises')
const path = require('node:path')
const { spawn } = require('node:child_process')
const { createHash } = require('node:crypto')
const { verifyManifest, updateBase, sha256 } = require('./update-policy.cjs')

function createUpdater({ app, config, fetch: fetchUpdate, launch = spawn }) {
  let manifest,
    busy = false,
    downloaded
  const base = updateBase(config)
  const folder = path.join(app.getPath('userData'), 'updates')
  const target = path.join(folder, 'DietDiary-update.exe')
  async function bytes(relative, limit) {
    const response = await fetchUpdate(base + relative, {
      redirect: 'error',
      signal: AbortSignal.timeout(120000),
      cache: 'no-store',
    })
    if (!response.ok || !response.body) throw new Error('Update unavailable')
    if (Number(response.headers.get('content-length')) > limit) throw new Error('Update too large')
    let length = 0
    const chunks = []
    for await (const chunk of response.body) {
      length += chunk.length
      if (length > limit) throw new Error('Update too large')
      chunks.push(Buffer.from(chunk))
    }
    return Buffer.concat(chunks)
  }
  const summary = () => ({
    supported: true,
    currentVersion: app.getVersion(),
    available: !!manifest?.newer,
    version: manifest?.version,
    ready: !!downloaded,
  })
  return {
    status() {
      return summary()
    },
    async check() {
      if (!app.isPackaged)
        return { supported: false, message: 'Cập nhật chỉ dùng trong bản đã cài.' }
      if (busy) throw new Error('Update busy')
      busy = true
      try {
        const next = verifyManifest(
          JSON.parse((await bytes('latest-windows.json', 65536)).toString('utf8')),
          config.publicKey,
          'windows',
          app.getVersion(),
        )
        if (manifest?.sha256 !== next.sha256) downloaded = undefined
        manifest = next
        return summary()
      } finally {
        busy = false
      }
    },
    async download() {
      if (!manifest?.newer || busy || !app.isPackaged) throw new Error('No update')
      busy = true
      downloaded = undefined
      let file
      try {
        await mkdir(folder, { recursive: true })
        await rm(target + '.part', { force: true })
        file = await open(target + '.part', 'wx')
        const hash = createHash('sha256')
        for (const part of manifest.parts) {
          const chunk = await bytes(part.name, part.size)
          if (chunk.length !== part.size || sha256(chunk) !== part.sha256)
            throw new Error('Part checksum mismatch')
          hash.update(chunk)
          await file.writeFile(chunk)
        }
        await file.close()
        file = undefined
        if (hash.digest('hex') !== manifest.sha256) throw new Error('Installer checksum mismatch')
        const { rename } = require('node:fs/promises')
        await rm(target, { force: true })
        await rename(target + '.part', target)
        downloaded = { ...manifest }
        return summary()
      } finally {
        if (file) await file.close()
        await rm(target + '.part', { force: true }).catch(() => {})
        busy = false
      }
    },
    async install() {
      if (!downloaded || busy || !app.isPackaged) throw new Error('No verified update')
      busy = true
      try {
        const file = await readFile(target)
        if (
          file.length !== downloaded.size ||
          sha256(file) !== downloaded.sha256 ||
          file.subarray(0, 2).toString() !== 'MZ'
        )
          throw new Error('Installer changed')
        // Fixed verified executable, no shell or renderer-controlled path/arguments.
        const child = launch(target, ['--updated', '/S', '--force-run'], {
          detached: true,
          stdio: 'ignore',
          windowsHide: true,
          shell: false,
        })
        await new Promise((resolve, reject) => {
          child.once('spawn', resolve)
          child.once('error', reject)
        })
        child.unref()
        app.quit()
        return { ...summary(), installing: true }
      } finally {
        busy = false
      }
    },
  }
}
module.exports = { createUpdater }

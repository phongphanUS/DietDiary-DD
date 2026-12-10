import assert from 'node:assert/strict'
import test from 'node:test'
import { generateKeyPairSync, sign } from 'node:crypto'
import { mkdtemp, readFile, writeFile, rm, rmdir } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { EventEmitter } from 'node:events'
import policy from '../desktop/update-policy.cjs'
import updater from '../desktop/updater.cjs'
const { publicKey, privateKey } = generateKeyPairSync('rsa', {
  modulusLength: 2048,
  publicKeyEncoding: { type: 'spki', format: 'pem' },
  privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
})
const file = Buffer.from('MZfixture-not-a-real-executable')
const part = { name: 'windows/0.2.0/part-000.bin', size: file.length, sha256: policy.sha256(file) }
const manifest = {
  platform: 'windows',
  version: '0.2.0',
  build: 2001,
  size: file.length,
  sha256: policy.sha256(file),
  parts: [part],
}
const envelope = (value: unknown) => {
  const payload = Buffer.from(JSON.stringify(value))
  return {
    payload: payload.toString('base64'),
    signature: sign('RSA-SHA256', payload, privateKey).toString('base64'),
  }
}
test('update signature, exact platform, bounds, traversal, duplicates and downgrade protection', () => {
  assert.equal(policy.verifyManifest(envelope(manifest), publicKey, 'windows', '0.1.2').newer, true)
  assert.equal(
    policy.verifyManifest(envelope(manifest), publicKey, 'windows', '0.2.0').newer,
    false,
  )
  const bad = envelope(manifest)
  bad.payload = Buffer.from(JSON.stringify({ ...manifest, version: '9.0.0' })).toString('base64')
  assert.throws(() => policy.verifyManifest(bad, publicKey, 'windows', '0.1.2'))
  for (const value of [
    { ...manifest, platform: 'android' },
    { ...manifest, size: 1 },
    { ...manifest, parts: [{ ...part, name: '../evil.exe' }] },
    { ...manifest, parts: [part, part] },
    { ...manifest, size: Infinity },
    { ...manifest, version: '1.2.3;calc' },
  ])
    assert.throws(() => policy.verifyManifest(envelope(value), publicKey, 'windows', '0.1.2'))
  assert.throws(() =>
    policy.updateBase({ baseUrl: 'http://example.test/storage/v1/object/public/app-updates/' }),
  )
})
test('updater downloads bounded chunks, rejects corruption, rechecks installer before a fixed-path launch', async () => {
  const directory = await mkdtemp(path.join(tmpdir(), 'dietdiary-updater-'))
  let corrupt = false,
    launches = 0,
    quits = 0
  const config = {
    baseUrl: 'https://example.supabase.co/storage/v1/object/public/app-updates/',
    publicKey,
  }
  const app = {
    isPackaged: true,
    getVersion: () => '0.1.2',
    getPath: (name: string) => (name === 'exe' ? path.join(directory, 'DietDiary.exe') : directory),
    quit: () => {
      quits++
    },
  }
  const instance = updater.createUpdater({
    app,
    config,
    fetch: async (url: string) =>
      new Response(
        url.endsWith('.json')
          ? JSON.stringify(envelope(manifest))
          : corrupt
            ? Buffer.from('corrupt')
            : file,
      ),
    launch: (target: string, args: string[], options: Record<string, unknown>) => {
      launches++
      assert.equal(target, path.join(directory, 'updates/DietDiary-update.exe'))
      assert.equal(options.shell, false)
      assert.equal(args[0], '--updated')
      const child = new EventEmitter() as EventEmitter & { unref: () => void }
      child.unref = () => {}
      queueMicrotask(() => child.emit('spawn'))
      return child
    },
  })
  try {
    await assert.rejects(instance.install())
    assert.equal(launches, 0)
    assert.equal((await instance.check()).available, true)
    corrupt = true
    await assert.rejects(instance.download())
    assert.equal(launches, 0)
    corrupt = false
    assert.equal((await instance.download()).ready, true)
    assert.deepEqual(await readFile(path.join(directory, 'updates/DietDiary-update.exe')), file)
    await writeFile(path.join(directory, 'updates/DietDiary-update.exe'), Buffer.from('MZchanged'))
    await assert.rejects(instance.install())
    assert.equal(launches, 0)
    await instance.download()
    await instance.install()
    assert.equal(launches, 1)
    assert.equal(quits, 1)
  } finally {
    await rm(path.join(directory, 'updates/DietDiary-update.exe'), { force: true })
    await rm(path.join(directory, 'updates/DietDiary-update.exe.part'), { force: true })
    await rmdir(path.join(directory, 'updates'))
    await rmdir(directory)
  }
})

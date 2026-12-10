import { generateKeyPairSync, sign, createHash } from 'node:crypto'
import { readFile, writeFile, mkdir, access, copyFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
const root = fileURLToPath(new URL('../', import.meta.url))
const configPath = path.join(root, 'updates/config.json')
const keyPath = path.join(root, 'artifacts/updates/signing-private.pem')
const hash = (b) => createHash('sha256').update(b).digest('hex')
await mkdir(path.dirname(keyPath), { recursive: true })
await mkdir(path.dirname(configPath), { recursive: true })
if (process.argv.includes('--init')) {
  let exists = false
  try {
    await access(keyPath)
    exists = true
  } catch {}
  if (!exists) {
    try {
      await access(configPath)
      throw new Error(
        'Public key already exists. Restore the original private signing key; do not replace it.',
      )
    } catch (error) {
      if (error.code !== 'ENOENT') throw error
    }
    const { privateKey, publicKey } = generateKeyPairSync('rsa', {
      modulusLength: 3072,
      publicKeyEncoding: { type: 'spki', format: 'pem' },
      privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
    })
    await writeFile(keyPath, privateKey, { flag: 'wx', mode: 0o600 })
    await writeFile(
      configPath,
      JSON.stringify(
        {
          baseUrl: 'https://ufaiztpvgmzyhvqjiyto.supabase.co/storage/v1/object/public/app-updates/',
          publicKey,
        },
        null,
        2,
      ) + '\n',
    )
  }
  await mkdir(path.join(root, 'android/app/src/main/assets'), { recursive: true })
  await copyFile(configPath, path.join(root, 'android/app/src/main/assets/update-config.json'))
  console.log(
    'Update public key prepared. Keep the private key in artifacts/updates secure and backed up. No key was printed or uploaded.',
  )
} else {
  const privateKey = await readFile(keyPath, 'utf8')
  const config = JSON.parse(await readFile(configPath, 'utf8'))
  const pkg = JSON.parse(await readFile(path.join(root, 'package.json'), 'utf8'))
  const gradle = await readFile(path.join(root, 'android/app/build.gradle'), 'utf8')
  const androidVersion = /versionName\s+"([\d.]+)"/.exec(gradle)[1]
  const build = Number(/versionCode\s+(\d+)/.exec(gradle)[1])
  const output = path.join(root, 'artifacts/updates/release')
  for (const platform of ['windows', 'android']) {
    const version = platform === 'windows' ? pkg.version : androidVersion
    const input =
      platform === 'windows'
        ? `artifacts/windows/DietDiary-${version}-Windows-x64-Setup.exe`
        : `artifacts/android/DietDiary-${version}.apk`
    const file = await readFile(path.join(root, input))
    const parts = []
    for (let offset = 0, index = 0; offset < file.length; offset += 16 * 1024 * 1024, index++) {
      const bytes = file.subarray(offset, offset + 16 * 1024 * 1024)
      const name = `${platform}/${version}/part-${String(index).padStart(3, '0')}.bin`
      await mkdir(path.dirname(path.join(output, name)), { recursive: true })
      await writeFile(path.join(output, name), bytes)
      parts.push({ name, size: bytes.length, sha256: hash(bytes) })
    }
    const payload = Buffer.from(
      JSON.stringify({
        platform,
        version,
        build:
          platform === 'android'
            ? build
            : Number(pkg.version.split('.').reduce((a, n) => a * 1000 + Number(n), 0)) + 1,
        size: file.length,
        sha256: hash(file),
        parts,
      }),
    )
    const signature = sign('RSA-SHA256', payload, privateKey).toString('base64')
    const { default: policy } = await import('../desktop/update-policy.cjs')
    policy.verifyManifest(
      { payload: payload.toString('base64'), signature },
      config.publicKey,
      platform,
      '0.0.0',
    )
    await writeFile(
      path.join(output, `latest-${platform}.json`),
      JSON.stringify({ payload: payload.toString('base64'), signature }),
    )
  }
  console.log(
    'Signed release prepared in artifacts/updates/release. Upload versioned parts first, latest-*.json last; never upload the private key.',
  )
}

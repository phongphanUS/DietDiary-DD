import { readFile } from 'node:fs/promises'
import policy from '../desktop/update-policy.cjs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
const root = fileURLToPath(new URL('../', import.meta.url))
const config = JSON.parse(await readFile(path.join(root, 'updates/config.json'), 'utf8'))
const key = process.env.SUPABASE_SERVICE_ROLE_KEY
const directory = path.join(root, 'artifacts/updates/release')
const names = [],
  expected = new Map()
policy.updateBase(config)
for (const platform of ['windows', 'android']) {
  const name = `latest-${platform}.json`
  const envelope = JSON.parse(await readFile(path.join(directory, name), 'utf8'))
  const manifest = policy.verifyManifest(envelope, config.publicKey, platform, '0.0.0')
  for (const part of manifest.parts) {
    names.push(part.name)
    expected.set(part.name, part)
  }
  names.push(name)
}
let total = 0
// Validate both complete releases before making any public write.
for (const name of names) {
  const body = await readFile(path.join(directory, name))
  const part = expected.get(name)
  if (part && (body.length !== part.size || policy.sha256(body) !== part.sha256))
    throw new Error('Release part changed: ' + name)
  total += body.length
}
console.log(
  `Prepared ${names.length} files, ${total} bytes. Public scope: installer parts and signed manifests only.`,
)
if (process.argv.includes('--dry-run')) process.exit(0)
if (!key)
  throw new Error(
    'Set SUPABASE_SERVICE_ROLE_KEY in this shell only; never put it in VITE_* or commit it. This command publishes the prepared release.',
  )
// Upload manifests last so clients never see a partial release. No automatic retry.
names.sort(
  (a, b) => Number(a.startsWith('latest-')) - Number(b.startsWith('latest-')) || a.localeCompare(b),
)
for (const name of names) {
  if (
    !/^(?:latest-(?:windows|android)\.json|(?:windows|android)\/[0-9.]+\/part-\d{3}\.bin)$/.test(
      name,
    )
  )
    throw new Error('Unexpected release file')
  const body = await readFile(path.join(directory, name))
  const url = config.baseUrl.replace('/object/public/', '/object/') + name
  const response = await fetch(url, {
    method: 'POST',
    redirect: 'error',
    headers: {
      Authorization: 'Bearer ' + key,
      apikey: key,
      'Content-Type': name.endsWith('.json') ? 'application/json' : 'application/octet-stream',
      'x-upsert': 'true',
      'cache-control': 'no-cache',
    },
    body,
    signal: AbortSignal.timeout(120000),
  })
  if (!response.ok)
    throw new Error('Upload failed with HTTP ' + response.status + '; no more files uploaded.')
  console.log('Published ' + name)
}
console.log('Release published. Test an update from a previous installed version on each platform.')

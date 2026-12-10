import { listPackage, extractFile } from '@electron/asar'
import { readFile, writeFile, stat } from 'node:fs/promises'
import { createHash } from 'node:crypto'
import { fileURLToPath } from 'node:url'
import path from 'node:path'
import assert from 'node:assert/strict'

const root = fileURLToPath(new URL('../', import.meta.url))
const pkg = JSON.parse(await readFile(path.join(root, 'package.json'), 'utf8'))
const unpackedOnly = process.argv.includes('--unpacked')
const archive = path.join(root, 'artifacts/windows/win-unpacked/resources/app.asar')
const paths = listPackage(archive).map((p) => p.replaceAll('\\', '/'))
const directories = new Set(['/desktop', '/dist', '/dist/assets'])
const allowed =
  /^\/(package\.json|THIRD_PARTY_NOTICES\.txt|desktop\/(main\.cjs|preload\.cjs|security\.cjs|updater\.cjs|update-policy\.cjs|update-config\.json|runtime-config\.json|icon\.ico)|dist\/(index\.html|favicon\.svg|assets\/[\w-]+\.(js|css|woff2?|png|jpe?g|svg|webp)))$/
const unexpected = paths.filter((p) => !directories.has(p) && !allowed.test(p))
assert.equal(
  unexpected.length,
  0,
  `Unexpected packaged files: ${unexpected.slice(0, 5).join(', ')}`,
)
const runtimePkg = JSON.parse(extractFile(archive, 'package.json').toString())
assert.equal(runtimePkg.version, pkg.version)
assert.equal(Object.keys(runtimePkg.dependencies ?? {}).length, 0)
assert.deepEqual(
  JSON.parse(extractFile(archive, 'desktop/update-config.json').toString()),
  JSON.parse(await readFile(path.join(root, 'updates/config.json'), 'utf8')),
)
// Ensure the packaged runtime is precisely the reviewed source, not a stale stage.
for (const name of [
  'main.cjs',
  'preload.cjs',
  'security.cjs',
  'updater.cjs',
  'update-policy.cjs',
  'icon.ico',
]) {
  assert.deepEqual(
    extractFile(archive, 'desktop/' + name),
    await readFile(path.join(root, 'desktop', name)),
  )
}
const setup = path.join(root, `artifacts/windows/DietDiary-${pkg.version}-Windows-x64-Setup.exe`)
const bytes = await readFile(
  unpackedOnly ? path.join(root, 'artifacts/windows/win-unpacked/DietDiary.exe') : setup,
)
assert.equal(bytes.subarray(0, 2).toString(), 'MZ')
const hash = createHash('sha256').update(bytes).digest('hex')
const report = {
  version: pkg.version,
  installer: unpackedOnly ? null : path.basename(setup),
  unpackedOnly,
  sizeBytes: unpackedOnly ? bytes.length : (await stat(setup)).size,
  sha256: hash,
  packagedPaths: paths.length,
  unexpectedFiles: unexpected.length,
  runtimeMatchesSource: true,
  signedByPublisher: false,
}
await writeFile(
  path.join(root, 'artifacts/windows-verification.json'),
  JSON.stringify(report, null, 2),
)
console.log(JSON.stringify(report, null, 2))

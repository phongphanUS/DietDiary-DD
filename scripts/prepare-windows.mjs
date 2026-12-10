import { mkdir, cp, readFile, writeFile, rm, readdir } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { loadEnv } from 'vite'

const root = fileURLToPath(new URL('../', import.meta.url))
const stage = path.join(root, 'artifacts', 'windows-stage')
// This fixed generated directory is the only directory this script removes.
if (path.dirname(stage) !== path.join(root, 'artifacts')) throw new Error('Invalid stage path')
const env = loadEnv('production', root, 'VITE_')
const rawUrl = process.env.VITE_SUPABASE_URL ?? env.VITE_SUPABASE_URL
const key = process.env.VITE_SUPABASE_PUBLISHABLE_KEY ?? env.VITE_SUPABASE_PUBLISHABLE_KEY
const url = new URL(rawUrl?.trim() ?? '')
if (
  url.protocol !== 'https:' ||
  url.username ||
  url.password ||
  url.pathname !== '/' ||
  url.search ||
  url.hash ||
  url.port ||
  !key?.trim().startsWith('sb_publishable_')
)
  throw new Error('Cần URL Supabase HTTPS và Publishable key hợp lệ để build Windows.')
const pkg = JSON.parse(await readFile(path.join(root, 'package.json'), 'utf8'))
const lock = JSON.parse(await readFile(path.join(root, 'package-lock.json'), 'utf8'))
await rm(stage, { recursive: true, force: true })
await mkdir(path.join(stage, 'desktop'), { recursive: true })
await cp(path.join(root, 'dist'), path.join(stage, 'dist'), { recursive: true })
const notices = [
  'DietDiary Windows — third-party frontend notices. Electron notices are distributed alongside DietDiary.exe.',
]
for (const [location, info] of Object.entries(lock.packages)) {
  if (!location.startsWith('node_modules/') || info.dev) continue
  const directory = path.join(root, location)
  const licenses = (await readdir(directory)).filter((name) => /^licen[cs]e(?:\..*)?$/i.test(name))
  for (const license of licenses)
    notices.push(
      `${location} @ ${info.version}\n\n${await readFile(path.join(directory, license), 'utf8')}`,
    )
}
await writeFile(
  path.join(stage, 'THIRD_PARTY_NOTICES.txt'),
  notices.join('\n\n--------------------\n\n'),
)
// Runtime allowlist: never copy .env, debug files, SDK caches or node_modules.
for (const name of [
  'main.cjs',
  'preload.cjs',
  'security.cjs',
  'updater.cjs',
  'update-policy.cjs',
  'icon.ico',
])
  await cp(path.join(root, 'desktop', name), path.join(stage, 'desktop', name))
await cp(path.join(root, 'updates/config.json'), path.join(stage, 'desktop/update-config.json'))
await writeFile(
  path.join(stage, 'desktop/runtime-config.json'),
  JSON.stringify({ supabaseOrigin: url.origin }),
)
await writeFile(
  path.join(stage, 'package.json'),
  JSON.stringify(
    {
      name: 'dietdiary-desktop',
      version: pkg.version,
      productName: 'DietDiary',
      description: 'Nhật ký dinh dưỡng DietDiary cho Windows',
      author: 'DietDiary',
      private: true,
      dependencies: {},
      main: 'desktop/main.cjs',
    },
    null,
    2,
  ),
)
const assets = await readdir(path.join(stage, 'dist/assets'))
if (assets.some((name) => name.endsWith('.map')))
  throw new Error('Không đưa source map vào bộ cài.')
console.log(
  'Đã chuẩn bị Windows runtime: chỉ giao diện build, desktop shell và cấu hình công khai.',
)

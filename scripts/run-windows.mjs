import { spawn } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
const root = fileURLToPath(new URL('../', import.meta.url))
const pkg = JSON.parse(readFileSync(path.join(root, 'package.json'), 'utf8'))
const cached = path.join(
  root,
  'artifacts/windows-tools',
  'electron-' + pkg.devDependencies.electron,
  'electron.exe',
)
const installed = path.join(root, 'node_modules/electron/dist/electron.exe')
const binary = existsSync(cached) ? cached : installed
if (!existsSync(binary))
  throw new Error('Chạy npm.cmd run windows:exe để tải runtime và chuẩn bị Windows trước.')
const entry = process.argv.includes('--smoke')
  ? 'scripts/smoke-windows.cjs'
  : 'artifacts/windows-stage'
const env = { ...process.env }
delete env.ELECTRON_RUN_AS_NODE
const child = spawn(binary, [entry], {
  cwd: root,
  env,
  stdio: 'inherit',
  windowsHide: process.argv.includes('--smoke'),
})
child.on('error', () => {
  console.error('Không chạy được Electron.')
  process.exitCode = 1
})
child.on('close', (code) => {
  process.exitCode = code ?? 1
})

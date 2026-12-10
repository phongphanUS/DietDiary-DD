import { spawn } from 'node:child_process'
import { readdir, readFile, stat } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('../', import.meta.url))
async function run(args) {
  return new Promise((resolve) => {
    const child = spawn(process.execPath, args, { cwd: root, stdio: ['ignore', 'pipe', 'inherit'] })
    let output = ''
    child.stdout.on('data', (chunk) => {
      output += chunk.toString()
      process.stdout.write(chunk)
    })
    child.on('error', (error) => {
      console.error(error.message)
      resolve({ code: 1, output })
    })
    child.on('close', (code) => resolve({ code: code ?? 1, output }))
  })
}
const files = (await readdir(new URL('../tests/', import.meta.url)))
  .filter((name) => name.endsWith('.test.ts'))
  .sort()
  .map((name) => 'tests/' + name)
const core = await run(['--experimental-strip-types', '--test', '--test-reporter=tap', ...files])
// Always run the audit even if the ordinary suite fails.
const auditStartedAt = Date.now()
const audit = await run(['--experimental-strip-types', 'tests/ai-edge-cases.audit.ts'])
let auditCounts = null
try {
  const report = new URL('../artifacts/ai-edge-audit-results.json', import.meta.url)
  if ((await stat(report)).mtimeMs >= auditStartedAt)
    auditCounts = JSON.parse(await readFile(report, 'utf8'))
} catch {
  // Missing/stale results must not turn an incomplete audit into a pass.
}
const count = (key) =>
  Number(core.output.match(new RegExp('^# ' + key + ' (\\d+)$', 'm'))?.[1] ?? NaN)
const coreTotal = count('tests'),
  corePassed = count('pass'),
  coreFailed = count('fail')
const hasSummary = Number.isFinite(coreTotal) && auditCounts !== null
const failed = core.code !== 0 || audit.code !== 0 || !hasSummary
if (hasSummary) {
  console.log('\nKết quả toàn bộ:')
  console.log('Bộ thường: ' + corePassed + '/' + coreTotal + ' đạt; ' + coreFailed + ' thất bại.')
  console.log(
    'Audit AI: ' +
      auditCounts.passed +
      '/' +
      auditCounts.total +
      ' đạt; ' +
      auditCounts.failed +
      ' thất bại.',
  )
  console.log(
    'Tổng: ' +
      (corePassed + auditCounts.passed) +
      '/' +
      (coreTotal + auditCounts.total) +
      ' đạt; ' +
      (coreFailed + auditCounts.failed) +
      ' thất bại.',
  )
} else console.error('\nChưa có kết quả đầy đủ của cả hai bộ.')
console.log(
  failed
    ? 'THẤT BẠI: còn ca không đạt hoặc chưa chạy xong.'
    : 'ĐẠT: cả hai bộ không có ca thất bại.',
)
process.exitCode = failed ? 1 : 0

import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { mkdtemp, readFile, rm, rmdir } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createServer as createViteServer } from 'vite'
import test, { type TestContext } from 'node:test'
import { aiDebugPath, aiDebugPlugin, createAiDebugMiddleware } from '../scripts/dev/ai-debug-server.ts'
import { createAiDebugEntry, parseAiDebugEntry } from '../src/domain/ai-debug.ts'

function entry() {
  return createAiDebugEntry(
    {
      requestId: '30000000-0000-4000-8000-000000000001',
      text: 'Món fixture sb_secret_not-a-real-key',
      date: '2026-10-14',
      today: '2026-10-14',
      previous: null,
      debug: true,
    },
    null,
    { code: 'AI_PROVIDER_TIMEOUT', message: 'fixture timeout' },
    50000,
  )
}
async function server(t: TestContext, fileLimit?: number) {
  const root = await mkdtemp(join(tmpdir(), 'dietdiary-log-test-'))
  const middleware = createAiDebugMiddleware(root, 'fixture-token', fileLimit)
  const http = createServer(
    (req, res) =>
      void middleware(req, res, () => {
        res.writeHead(404)
        res.end()
      }),
  )
  await new Promise<void>((resolve) => http.listen(0, '127.0.0.1', resolve))
  const address = http.address()
  assert.ok(address && typeof address !== 'string')
  const origin = 'http://127.0.0.1:' + address.port
  t.after(async () => {
    http.closeAllConnections()
    await new Promise<void>((resolve, reject) =>
      http.close((error) => (error ? reject(error) : resolve())),
    )
    // Only named test files; no recursive removal of computed directories.
    for (const name of ['ai-debug.jsonl', 'ai-debug.previous.jsonl'])
      await rm(join(root, 'artifacts', name), { force: true })
    await rmdir(join(root, 'artifacts')).catch(() => {})
    await rmdir(root)
  })
  return {
    file: join(root, 'artifacts', 'ai-debug.jsonl'),
    previous: join(root, 'artifacts', 'ai-debug.previous.jsonl'),
    post: (body: unknown = entry(), headers: Record<string, string> = {}) =>
      fetch(origin + aiDebugPath, {
        method: 'POST',
        headers: {
          Origin: origin,
          'Content-Type': 'application/json',
          'X-DietDiary-Debug': 'fixture-token',
          ...headers,
        },
        body: JSON.stringify(body),
      }),
    origin,
  }
}
test('file JSONL ghi đủ các lượt đồng thời, che key và không lưu trường ngoài schema', async (t) => {
  const s = await server(t)
  const replies = await Promise.all(
    Array.from({ length: 8 }, (_, i) =>
      s.post({
        ...entry(),
        durationMs: i,
        headers: { secret: 'forbidden' },
        file: '../../forbidden',
      }),
    ),
  )
  assert.ok(replies.every((response) => response.status === 204))
  const text = await readFile(s.file, 'utf8')
  const rows = text
    .trim()
    .split('\n')
    .map((row) => parseAiDebugEntry(JSON.parse(row)))
  assert.equal(rows.length, 8)
  assert.equal(new Set(rows.map((row) => row.durationMs)).size, 8)
  assert.equal(text.includes('forbidden'), false)
  assert.equal(text.includes('not-a-real-key'), false)
  assert.equal(rows[0].finalTotals, null)
})
test('endpoint không cho đọc log, sai token/origin/JSON/schema và body quá lớn bị chặn', async (t) => {
  const s = await server(t)
  assert.equal((await fetch(s.origin + aiDebugPath)).status, 405)
  assert.equal((await s.post(entry(), { 'X-DietDiary-Debug': 'bad' })).status, 403)
  assert.equal((await s.post(entry(), { Origin: 'https://other.example' })).status, 403)
  assert.equal((await s.post(entry(), { 'Content-Type': 'text/plain' })).status, 415)
  assert.equal((await s.post({ ...entry(), durationMs: -1 })).status, 400)
  assert.equal((await s.post({ text: 'x'.repeat(300000) })).status, 413)
  await assert.rejects(readFile(s.file), { code: 'ENOENT' })
})
test('rotation giới hạn dung lượng, giữ một file trước và tiếp tục ghi', async (t) => {
  const s = await server(t, 1)
  for (let i = 0; i < 3; i++)
    assert.equal((await s.post({ ...entry(), durationMs: i })).status, 204)
  assert.equal(JSON.parse(await readFile(s.file, 'utf8')).durationMs, 2)
  assert.equal(JSON.parse(await readFile(s.previous, 'utf8')).durationMs, 1)
})
test('Vite chặn tải file log và giữ deny mặc định; chỉ có middleware dev', async (t) => {
  const root = await mkdtemp(join(tmpdir(), 'dietdiary-vite-log-test-'))
  const plugin = aiDebugPlugin()
  assert.equal(plugin.apply, 'serve')
  assert.equal(plugin.configurePreviewServer, undefined)
  const vite = await createViteServer({
    root,
    configFile: false,
    plugins: [plugin],
    logLevel: 'silent',
    server: { host: '127.0.0.1', port: 0 },
  })
  await vite.listen()
  t.after(async () => {
    await vite.close()
    await rm(join(root, 'artifacts', 'ai-debug.jsonl'), { force: true })
    await rmdir(join(root, 'artifacts')).catch(() => {})
    await rmdir(root)
  })
  const token = JSON.parse(String(vite.config.define?.__DEV_AI_LOG_TOKEN__))
  const address = vite.httpServer!.address()
  assert.ok(address && typeof address !== 'string')
  const origin = 'http://127.0.0.1:' + address.port
  assert.equal(
    (
      await fetch(origin + aiDebugPath, {
        method: 'POST',
        headers: {
          Origin: origin,
          'Content-Type': 'application/json',
          'X-DietDiary-Debug': token,
        },
        body: JSON.stringify(entry()),
      })
    ).status,
    204,
  )
  assert.equal((await fetch(origin + '/artifacts/ai-debug.jsonl')).status, 403)
  assert.ok(vite.config.server.fs.deny.includes('*.{crt,pem,key,p12,pfx,cer,der}'))
  const saved = JSON.parse(await readFile(join(root, 'artifacts', 'ai-debug.jsonl'), 'utf8'))
  assert.equal(saved.error.code, 'AI_PROVIDER_TIMEOUT')
})

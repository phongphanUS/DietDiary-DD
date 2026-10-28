import { mkdir, writeFile } from 'node:fs/promises'
try {
  process.loadEnvFile('.env.label-eval.local')
} catch {
  /* Environment may supply keys. */
}
const targets = [
  { provider: 'openai', model: 'gpt-6-astra' },
  { provider: 'openai', model: 'gpt-5.6-sol' },
  { provider: 'gemini', model: 'gemini-4-argon' },
]
const results = []
for (const target of targets) {
  const key = process.env[target.provider === 'openai' ? 'OPENAI_API_KEY' : 'GEMINI_API_KEY']
  if (!key?.trim()) {
    results.push({ ...target, status: 'missing_key' })
    continue
  }
  try {
    const url =
      target.provider === 'openai'
        ? `https://api.openai.com/v1/models/${target.model}`
        : `https://generativelanguage.googleapis.com/v1beta/models/${target.model}`
    const response = await fetch(url, {
      headers:
        target.provider === 'openai'
          ? { Authorization: `Bearer ${key}` }
          : { 'x-goog-api-key': key },
      signal: AbortSignal.timeout(30000),
    })
    const data = await response.json()
    const safeCode = (value) =>
      typeof value === 'string' && /^[a-zA-Z0-9_.-]{1,80}$/.test(value) ? value : null
    results.push({
      ...target,
      status: response.ok ? 'metadata_accessible' : 'api_error',
      httpStatus: response.status,
      modelReported: response.ok ? (data.id ?? data.name) : null,
      errorCode: safeCode(data.error?.code),
      errorStatus: safeCode(data.error?.status),
    })
  } catch {
    results.push({ ...target, status: 'request_error' })
  }
}
await mkdir('artifacts/label-benchmark', { recursive: true })
await writeFile(
  'artifacts/label-benchmark/access-2026-10-20.json',
  JSON.stringify({ checkedOn: '2026-10-20', inferenceRequests: 0, results }, null, 2),
)
console.log(JSON.stringify(results))

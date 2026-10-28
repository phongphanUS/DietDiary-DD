import { readFile, writeFile, mkdir } from 'node:fs/promises'
import { createHash } from 'node:crypto'
import path from 'node:path'
import { reserve, settle } from './label-eval-budget.mjs'

const arg = (name) => {
  const i = process.argv.indexOf(name)
  return i < 0 ? undefined : process.argv[i + 1]
}
const provider = arg('--provider') ?? 'gemini'
const model = arg('--model') ?? (provider === 'gemini' ? 'gemini-3.8-flash' : 'gpt-4o-mini')
const detail = arg('--detail') ?? 'high'
const limit = Number(arg('--limit') ?? '2')
const reasoningEffort = arg('--reasoning') ?? 'medium'
const maxOutputTokens = Number(arg('--max-output') ?? '4096')
const budgetLedgerPath = arg('--budget-ledger')
if (
  !['gemini', 'openai'].includes(provider) ||
  !['low', 'high', 'original'].includes(detail) ||
  !['low', 'medium', 'high'].includes(reasoningEffort) ||
  !Number.isInteger(maxOutputTokens) ||
  maxOutputTokens < 512 ||
  maxOutputTokens > 8192 ||
  !Number.isInteger(limit) ||
  limit < 1 ||
  limit > 30 ||
  !/^[a-zA-Z0-9.-]+$/.test(model)
)
  throw new Error('invalid_arguments')
const root = path.resolve('artifacts/label-benchmark')
const manifestPath = arg('--manifest') ?? path.join(root, 'manifest.json')
const truthPath = arg('--truth') ?? 'scripts/label-evaluation/label-benchmark-ground-truth.json'
const manifest = JSON.parse(await readFile(manifestPath, 'utf8'))
const truth = JSON.parse(await readFile(truthPath, 'utf8'))
const imageRoot = path.dirname(path.resolve(manifestPath))
const fields = truth.fields
const selectedIds = arg('--ids')?.split(',')
if (
  selectedIds &&
  selectedIds.some((id) => !manifest.cases.some((c) => c.id === id && truth.cases[id]))
)
  throw new Error('unknown_case_id')
const cases = manifest.cases
  .filter((c) => truth.cases[c.id] && (!selectedIds || selectedIds.includes(c.id)))
  .sort((a, b) => a.id.localeCompare(b.id))
for (const c of cases) {
  const bytes = await readFile(path.join(imageRoot, c.image))
  if (createHash('sha256').update(bytes).digest('hex') !== c.sha256)
    throw new Error('image_hash_mismatch')
}
if (process.argv.includes('--validate-only')) {
  console.log(
    JSON.stringify({
      validatedImages: cases.length,
      scoredFields: fields.length,
      independentLabelGroups: new Set(cases.map((c) => truth.cases[c.id].group)).size,
      networkRequests: 0,
    }),
  )
  process.exit(0)
}
let budgetLedger = null
if (model === 'gpt-5.6-luna') {
  if (!budgetLedgerPath) throw new Error('luna_requires_approved_budget_ledger')
  budgetLedger = JSON.parse(await readFile(budgetLedgerPath, 'utf8'))
  if (
    provider !== 'openai' ||
    detail !== 'original' ||
    reasoningEffort !== 'medium' ||
    maxOutputTokens !== 4096 ||
    budgetLedger.model !== model ||
    budgetLedger.approvedTotalVnd !== 5000 ||
    budgetLedger.approval !== 'user_okay_2026-10-27' ||
    budgetLedger.apiCapUsd > 5000 / (26000 * 1.25) ||
    budgetLedger.apiCapUsd <= 0
  )
    throw new Error('budget_configuration_mismatch')
}
// Secrets never enter prompts, request URLs, output files, or error messages.
try {
  process.loadEnvFile('.env.label-eval.local')
} catch {
  /* Environment variables may be supplied directly. */
}
const apiKey = process.env[provider === 'gemini' ? 'GEMINI_API_KEY' : 'OPENAI_API_KEY']
if (!apiKey || !apiKey.trim()) {
  console.log(JSON.stringify({ status: 'missing_api_key', provider, model, requests: 0 }))
  process.exit(2)
}
const nullableNumber = { type: ['number', 'null'] }
const properties = {
  name: { type: ['string', 'null'] },
  basisQuantity: nullableNumber,
  basisUnit: { type: ['string', 'null'], enum: ['g', 'ml', 'serving', null] },
  kcal: nullableNumber,
  proteinG: nullableNumber,
  carbsG: nullableNumber,
  fatG: nullableNumber,
  needsReview: { type: 'boolean' },
  issues: { type: 'array', items: { type: 'string' } },
}
const schema = {
  type: 'object',
  properties,
  required: Object.keys(properties),
  additionalProperties: false,
}
const prompt = `Extract only nutrition printed visibly in this image. Do not use memory, internet, brand knowledge, or inferred 4/4/9 calories. If a per-100g or per-100ml column is visible, choose it; otherwise choose the printed serving and its explicit g/ml mass or volume. Never mix columns. Preserve the printed calorie value, total carbohydrate (not sugar) and total fat (not saturated fat). Ignore %DV and calories from fat. Decimal comma means decimal point. Missing/unreadable values are null, never zero. If the basis is cropped or unreadable, both basisQuantity and basisUnit must be null, even for a familiar product. Extract still-readable nutrients without inventing the basis. If only kJ is printed, kcal must be null and record it in issues; conversion is done by application code. For inequalities such as <1g, return null for the exact value and put the inequality in issues. needsReview is true when any basis or kcal/P/C/F field is missing, ambiguous or an inequality; otherwise false. Name is only visible product name, null if absent. Return one JSON object matching the schema.`
const runId = new Date().toISOString().replace(/[:.]/g, '-')
const outputDir = path.join(root, 'runs', `${provider}-${model}-${detail}-${runId}`)
await mkdir(outputDir, { recursive: true })
const outcomes = []
let stopReason = null
for (const c of cases.slice(0, limit)) {
  let budgetEntry = null
  if (budgetLedger) {
    const imageTokens = budgetLedger.imageTokenBounds[c.id]
    if (!Number.isSafeInteger(imageTokens) || imageTokens <= 0)
      throw new Error('missing_image_token_bound')
    // UTF-8 byte length is a conservative text/schema token bound; overhead is additional.
    const inputBound =
      imageTokens + Buffer.byteLength(prompt + JSON.stringify(schema), 'utf8') + 2048
    budgetEntry = reserve(budgetLedger, c.id, inputBound, maxOutputTokens)
    if (!budgetEntry) {
      stopReason = 'approved_budget_limit'
      break
    }
    budgetLedger.entries.push(budgetEntry)
    // Persist BEFORE sending: interrupted/unknown requests keep their full reservation.
    await writeFile(budgetLedgerPath, JSON.stringify(budgetLedger, null, 2))
  }
  const bytes = await readFile(path.join(imageRoot, c.image))
  const base64 = bytes.toString('base64')
  const started = performance.now()
  let response
  try {
    if (provider === 'gemini') {
      response = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
          body: JSON.stringify({
            contents: [
              {
                role: 'user',
                parts: [{ text: prompt }, { inlineData: { mimeType: 'image/jpeg', data: base64 } }],
              },
            ],
            generationConfig: {
              responseMimeType: 'application/json',
              responseJsonSchema: schema,
              maxOutputTokens,
            },
          }),
          signal: AbortSignal.timeout(60000),
        },
      )
    } else {
      response = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
        body: JSON.stringify({
          model,
          ...(budgetLedger ? { service_tier: 'default' } : {}),
          ...(model.startsWith('gpt-4')
            ? { temperature: 0, max_tokens: maxOutputTokens }
            : { max_completion_tokens: maxOutputTokens, reasoning_effort: reasoningEffort }),
          messages: [
            {
              role: 'user',
              content: [
                { type: 'text', text: prompt },
                {
                  type: 'image_url',
                  image_url: { url: `data:image/jpeg;base64,${base64}`, detail },
                },
              ],
            },
          ],
          response_format: {
            type: 'json_schema',
            json_schema: { name: 'nutrition_label', strict: true, schema },
          },
        }),
        signal: AbortSignal.timeout(60000),
      })
    }
    if (!response.ok) {
      let errorCode = null
      let errorParam = null
      let errorStatus = null
      try {
        const body = await response.json()
        const safe = (value) =>
          typeof value === 'string' && /^[a-zA-Z0-9_.-]{1,80}$/.test(value) ? value : null
        errorCode = safe(body.error?.code)
        errorParam = safe(body.error?.param)
        errorStatus = safe(body.error?.status)
      } catch {
        /* Never log raw provider errors or request headers. */
      }
      const outcome = {
        id: c.id,
        status: 'api_error',
        httpStatus: response.status,
        errorCode,
        errorParam,
        errorStatus,
        elapsedMs: performance.now() - started,
      }
      outcomes.push(outcome)
      stopReason = `http_${response.status}`
      break // No automated retries or paid fallback.
    }
    const data = await response.json()
    const rawText =
      provider === 'gemini'
        ? data.candidates?.[0]?.content?.parts
            ?.filter((p) => !p.thought)
            .map((p) => p.text ?? '')
            .join('')
        : data.choices?.[0]?.message?.content
    const usage =
      provider === 'gemini'
        ? {
            input: data.usageMetadata?.promptTokenCount ?? null,
            output: data.usageMetadata?.candidatesTokenCount ?? null,
            thinking: data.usageMetadata?.thoughtsTokenCount ?? null,
            total: data.usageMetadata?.totalTokenCount ?? null,
          }
        : {
            input: data.usage?.prompt_tokens ?? null,
            output: data.usage?.completion_tokens ?? null,
            total: data.usage?.total_tokens ?? null,
            cached: data.usage?.prompt_tokens_details?.cached_tokens ?? 0,
            thinking: data.usage?.completion_tokens_details?.reasoning_tokens ?? 0,
          }
    let extracted = null
    try {
      extracted = JSON.parse(rawText)
    } catch {
      /* Invalid JSON is a measured failure. */
    }
    const shapeValid =
      extracted &&
      Object.keys(properties).every((k) => Object.hasOwn(extracted, k)) &&
      Object.keys(extracted).every((k) => Object.hasOwn(properties, k)) &&
      fields.every((k) =>
        k === 'basisUnit'
          ? [null, 'g', 'ml', 'serving'].includes(extracted[k])
          : k === 'needsReview'
            ? typeof extracted[k] === 'boolean'
            : extracted[k] === null ||
              (typeof extracted[k] === 'number' &&
                Number.isFinite(extracted[k]) &&
                extracted[k] >= 0),
      ) &&
      (extracted.name === null || typeof extracted.name === 'string') &&
      Array.isArray(extracted.issues) &&
      extracted.issues.every((v) => typeof v === 'string')
    const expected = Object.fromEntries(fields.map((f, i) => [f, truth.cases[c.id].values[i]]))
    const matches = Object.fromEntries(
      fields.map((f) => [
        f,
        Boolean(
          shapeValid &&
            (typeof expected[f] === 'number'
              ? extracted[f] !== null && Math.abs(extracted[f] - expected[f]) < 0.000001
              : extracted[f] === expected[f]),
        ),
      ]),
    )
    const outcome = {
      id: c.id,
      group: truth.cases[c.id].group,
      tags: truth.cases[c.id].tags,
      status: shapeValid ? 'ok' : 'invalid_output',
      modelReported: data.modelVersion ?? data.model ?? null,
      elapsedMs: performance.now() - started,
      usage,
      extracted,
      expected,
      matches,
      allFieldsMatch: Object.values(matches).every(Boolean),
      rawText: rawText ?? null,
    }
    outcomes.push(outcome)
    if (budgetLedger) {
      const settled = settle(budgetEntry, usage)
      budgetLedger.entries[budgetLedger.entries.length - 1] = settled
      await writeFile(budgetLedgerPath, JSON.stringify(budgetLedger, null, 2))
      if (settled.status !== 'settled') stopReason = settled.status
    }
    await writeFile(path.join(outputDir, `${c.id}.json`), JSON.stringify(outcome, null, 2))
    console.log(
      JSON.stringify({
        id: c.id,
        status: outcome.status,
        allFieldsMatch: outcome.allFieldsMatch,
        elapsedMs: Math.round(outcome.elapsedMs),
        usage,
      }),
    )
  } catch {
    outcomes.push({
      id: c.id,
      status: 'request_or_parse_error',
      elapsedMs: performance.now() - started,
    })
    stopReason = 'request_or_parse_error'
    break
  }
  if (stopReason) break
  // Conservative Free-tier pacing; stop at quota errors instead of retrying.
  if (provider === 'gemini' && outcomes.length < Math.min(cases.length, limit))
    await new Promise((resolve) => setTimeout(resolve, 13000))
}
const scored = outcomes.filter((o) => o.matches)
const summary = {
  provider,
  model,
  detail,
  reasoningEffort: provider === 'openai' && !model.startsWith('gpt-4') ? reasoningEffort : null,
  maxOutputTokens,
  datasetSha256: createHash('sha256')
    .update(await readFile(manifestPath))
    .digest('hex'),
  truthSha256: createHash('sha256')
    .update(await readFile(truthPath))
    .digest('hex'),
  runId,
  prompt,
  schema,
  requested: Math.min(limit, cases.length),
  attempted: outcomes.length,
  scored: scored.length,
  allFieldsCorrect: scored.filter((o) => o.allFieldsMatch).length,
  perField: Object.fromEntries(
    fields.map((f) => [
      f,
      { correct: scored.filter((o) => o.matches[f]).length, total: scored.length },
    ]),
  ),
  groups: Object.fromEntries(
    [...new Set(scored.map((o) => o.group))].map((g) => [
      g,
      {
        correct: scored.filter((o) => o.group === g && o.allFieldsMatch).length,
        total: scored.filter((o) => o.group === g).length,
      },
    ]),
  ),
  stopReason,
  outcomes,
  budgetLedger: budgetLedgerPath ?? null,
}
await writeFile(path.join(outputDir, 'summary.json'), JSON.stringify(summary, null, 2))
console.log(
  JSON.stringify({
    summary: path.relative(process.cwd(), path.join(outputDir, 'summary.json')),
    attempted: summary.attempted,
    scored: summary.scored,
    allFieldsCorrect: summary.allFieldsCorrect,
    stopReason,
  }),
)
if (stopReason || scored.some((o) => !o.allFieldsMatch)) process.exitCode = 1

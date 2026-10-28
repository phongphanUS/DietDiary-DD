// Standalone local benchmark. Does not load .env, answer keys, or app dependencies.
import { readFile, writeFile, mkdir } from 'node:fs/promises'
import { createHash } from 'node:crypto'
import path from 'node:path'
import { pathToFileURL } from 'node:url'

const root = path.resolve('artifacts/local-ocr-2026-10-26')
const enhanced = process.argv.includes('--enhanced')
const { createWorker, PSM } = await import(
  pathToFileURL(path.join(root, 'runtime-js/node_modules/tesseract.js/src/index.js'))
)
const langs = ['eng', 'vie', 'fra', 'ita']
const langPath = path.join(root, 'models/tesseract')
await mkdir(langPath, { recursive: true })
for (const lang of langs) {
  const file = path.join(langPath, `${lang}.traineddata.gz`)
  try {
    await readFile(file)
  } catch {
    // Download model weights only. Images never leave this machine.
    const url = `https://cdn.jsdelivr.net/npm/@tesseract.js-data/${lang}/4.0.0_best_int/${lang}.traineddata.gz`
    const response = await fetch(url, { signal: AbortSignal.timeout(120000) })
    if (!response.ok) throw new Error(`model_download_${response.status}`)
    await writeFile(file, Buffer.from(await response.arrayBuffer()))
  }
}
const initialized = performance.now()
const worker = await createWorker(langs, 1, { langPath, cachePath: langPath })
await worker.setParameters({
  tessedit_pageseg_mode: enhanced ? PSM.SINGLE_BLOCK : PSM.AUTO,
  preserve_interword_spaces: '1',
})
const initSeconds = (performance.now() - initialized) / 1000
const { cases } = JSON.parse(await readFile(path.join(root, 'inputs.json'), 'utf8'))
const out = path.join(root, enhanced ? 'tesseract-enhanced' : 'tesseract')
await mkdir(out, { recursive: true })
const config = {
  engine: 'tesseract.js',
  version: '7.0.0',
  langs,
  psm: enhanced ? 'SINGLE_BLOCK (6)' : 'AUTO (3)',
  preprocessing: enhanced
    ? 'grayscale, autocontrast cutoff=1, upscale short images to long edge 1600 (max 2x), unsharp radius=1 percent=100 threshold=3; no crop'
    : 'original bytes, no crop/rotation/resize',
  device: 'CPU/WASM Node.js',
  initSeconds,
}
try {
  for (const item of cases) {
    const bytes = await readFile(item.image)
    if (createHash('sha256').update(bytes).digest('hex') !== item.sha256)
      throw new Error('hash_mismatch')
    const started = performance.now()
    const image = enhanced ? await readFile(path.join(root, 'prepared', `${item.id}.png`)) : bytes
    const { data } = await worker.recognize(image, {}, { text: true, tsv: true })
    const words = (data.tsv ?? '')
      .split('\n')
      .slice(1)
      .flatMap((line) => {
        const columns = line.split('\t')
        if (columns[0] !== '5' || !columns[11]?.trim()) return []
        const [x, y, w, h] = columns.slice(6, 10).map(Number)
        return [
          {
            text: columns.slice(11).join('\t'),
            score: Number(columns[10]) / 100,
            box: [x, y, x + w, y + h],
            lineId: columns.slice(1, 5).join('-'),
          },
        ]
      })
    const result = {
      ...config,
      id: item.id,
      sha256: item.sha256,
      inferenceImageSha256: createHash('sha256').update(image).digest('hex'),
      seconds: (performance.now() - started) / 1000,
      text: data.text,
      words,
    }
    await writeFile(path.join(out, `${item.id}.json`), JSON.stringify(result, null, 2))
    console.log(
      JSON.stringify({
        engine: config.engine,
        id: item.id,
        words: words.length,
        seconds: result.seconds,
      }),
    )
  }
} finally {
  await worker.terminate()
}

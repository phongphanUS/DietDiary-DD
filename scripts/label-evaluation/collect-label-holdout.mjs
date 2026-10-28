import { mkdir, writeFile } from 'node:fs/promises'
import { createHash } from 'node:crypto'
const root = 'artifacts/label-holdout-2026-10-20'
await mkdir(`${root}/images`, { recursive: true })
const headers = { 'User-Agent': 'DietDiary-Label-Evaluation/0.2 (local research)' }
const source =
  'https://world.openfoodfacts.org/api/v2/search?countries_tags_en=vietnam&page_size=40&fields=code,product_name,selected_images'
const response = await fetch(source, { headers, signal: AbortSignal.timeout(30000) })
if (!response.ok) throw new Error('public_source_unavailable')
const data = await response.json()
const excluded = new Set([
  '8934673501354',
  '8934673607827',
  '4800194173223',
  '4800194179904',
  '4891208040136',
  '4800194151320',
  '3017620422003',
  '5449000000996',
  '5000159484695',
  '7622210449283',
])
const cases = []
const candidates = [{ code: '8935217400393' }, { code: '8934673502351' }, ...(data.products ?? [])]
const seen = new Set()
for (let product of candidates) {
  if (seen.has(product.code)) continue
  seen.add(product.code)
  if (excluded.has(product.code)) continue
  // Search responses can omit nutrition-image selections; read the product's
  // exact image revision instead of treating a front photo as a nutrition label.
  if (!product.selected_images?.nutrition?.display) {
    try {
      const detail = await fetch(
        `https://world.openfoodfacts.org/api/v2/product/${product.code}.json`,
        { headers, signal: AbortSignal.timeout(20000) },
      )
      if (!detail.ok) continue
      product = (await detail.json()).product
      if (!product) continue
    } catch {
      continue
    }
  }
  const nutrition = product.selected_images?.nutrition?.display ?? {}
  const language = nutrition.vi ? 'vi' : nutrition.en ? 'en' : Object.keys(nutrition)[0]
  if (!language) continue
  const imageUrl = nutrition[language].replace(/\.400\.jpg$/, '.full.jpg')
  try {
    const image = await fetch(imageUrl, { headers, signal: AbortSignal.timeout(20000) })
    if (!image.ok || !image.headers.get('content-type')?.startsWith('image/')) continue
    const bytes = Buffer.from(await image.arrayBuffer())
    if (bytes.length > 15 * 1024 * 1024) continue
    const id = `holdout-${product.code}-${language}`
    await writeFile(`${root}/images/${id}.jpg`, bytes)
    cases.push({
      id,
      image: `images/${id}.jpg`,
      imageUrl,
      sha256: createHash('sha256').update(bytes).digest('hex'),
      sourceUrl: `https://world.openfoodfacts.org/product/${product.code}`,
      productGroup: product.code,
      language,
      productNameForCatalogOnly: product.product_name,
      attribution:
        'Open Food Facts contributors; images CC BY-SA; metadata ODbL. Answers must be transcribed from exact image.',
    })
    if (cases.length === 8) break
  } catch {
    /* Log no SDK or remote content. */
  }
}
await writeFile(
  `${root}/manifest.json`,
  JSON.stringify({ version: 1, collectedOn: '2026-10-20', source, cases }, null, 2),
)
console.log(
  JSON.stringify(
    cases.map((c) => ({ id: c.id, name: c.productNameForCatalogOnly, language: c.language })),
  ),
)

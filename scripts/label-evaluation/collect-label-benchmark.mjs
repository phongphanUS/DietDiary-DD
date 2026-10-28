import { mkdir, writeFile, readFile } from 'node:fs/promises'
import { createHash } from 'node:crypto'
import path from 'node:path'

// Public evaluation assets only. Never import these into a user's Food library.
const root = path.resolve('artifacts/label-benchmark')
await mkdir(path.join(root, 'images'), { recursive: true })
const headers = { 'User-Agent': 'DietDiary-Label-Evaluation/0.1 (local research)' }
const fetchPublic = (url) => fetch(url, { headers, signal: AbortSignal.timeout(25000) })
const cases = []
const errors = []
async function download(id, url, info) {
  const destination = path.join(root, 'images', `${id}.jpg`)
  try {
    let bytes
    try {
      bytes = await readFile(destination)
    } catch {
      const response = await fetchPublic(url)
      if (!response.ok || !response.headers.get('content-type')?.startsWith('image/'))
        throw new Error('invalid_image_response')
      bytes = Buffer.from(await response.arrayBuffer())
      if (bytes.length > 15 * 1024 * 1024) throw new Error('image_too_large')
      await writeFile(destination, bytes)
    }
    cases.push({
      id,
      image: `images/${id}.jpg`,
      imageUrl: url,
      sha256: createHash('sha256').update(bytes).digest('hex'),
      bytes: bytes.length,
      ...info,
      expected: null,
      reviewStatus: 'pending_visual_review',
    })
  } catch {
    errors.push({ id, stage: 'download' })
  }
}
await Promise.allSettled(
  [1, 2, 3, 4].map((i) =>
    download(`fda-${i}`, `https://www.fda.gov/files/nutrition-facts-label-download-image${i}.jpg`, {
      sourceUrl:
        'https://www.fda.gov/food/nutrition-food-labeling-and-critical-foods/nutrition-facts-label-images-download',
      sourceKind: 'educational_label',
      language: 'en',
      productGroup: `fda-${i}`,
      attribution: 'U.S. FDA, educational nutrition-label example; not an actual product',
    }),
  ),
)
const codes = [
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
]
// Small sequential API requests avoid hammering the public source.
for (const code of codes) {
  try {
    const response = await fetchPublic(
      `https://world.openfoodfacts.org/api/v2/product/${code}.json`,
    )
    if (!response.ok) throw new Error('source_unavailable')
    const { product } = await response.json()
    if (!product) throw new Error('product_missing')
    await writeFile(
      path.join(root, `source-${code}.json`),
      JSON.stringify(
        {
          code,
          product_name: product.product_name,
          selected_images: product.selected_images,
          nutrition_data_per: product.nutrition_data_per,
          serving_size: product.serving_size,
          nutriments: product.nutriments,
          last_modified_t: product.last_modified_t,
        },
        null,
        2,
      ),
    )
    const selected = Object.entries(product.selected_images?.nutrition?.display ?? {})
      .sort(([a], [b]) => (a === 'vi' ? -1 : b === 'vi' ? 1 : a.localeCompare(b)))
      .slice(0, 2)
    for (const [language, displayUrl] of selected) {
      const fullUrl = displayUrl.replace(/\.400\.jpg$/, '.full.jpg')
      await download(`off-${code}-${language}`, fullUrl, {
        sourceUrl: `https://world.openfoodfacts.org/product/${code}`,
        sourceKind: 'product_photo',
        productGroup: code,
        productNameForCatalogOnly: product.product_name ?? null,
        language,
        attribution:
          'Open Food Facts contributors; product images CC BY-SA. Metadata ODbL. Verify against this exact image, not blindly against database nutriments.',
      })
    }
  } catch {
    errors.push({ id: code, stage: 'product_source' })
  }
}
await writeFile(
  path.join(root, 'manifest.json'),
  JSON.stringify(
    {
      version: 1,
      collectedOn: '2026-10-15',
      purpose: 'local model evaluation only',
      modelRuns: 0,
      cases,
      errors,
    },
    null,
    2,
  ),
)
console.log(
  JSON.stringify({
    collected: cases.length,
    educational: cases.filter((c) => c.sourceKind === 'educational_label').length,
    productPhotos: cases.filter((c) => c.sourceKind === 'product_photo').length,
    productGroups: new Set(
      cases.filter((c) => c.sourceKind === 'product_photo').map((c) => c.productGroup),
    ).size,
    errors,
  }),
)

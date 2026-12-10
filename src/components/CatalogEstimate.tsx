import type { CatalogOrigin } from '../domain/model.ts'
import { readCatalogOrigin } from '../domain/nutrition-catalog.ts'

export default function CatalogEstimate({ origin }: { origin: CatalogOrigin }) {
  const note = readCatalogOrigin(origin)?.estimateNote
  return note ? <p className="catalog-estimate">Ước tính · {note}</p> : null
}

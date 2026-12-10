import type { CatalogOrigin, Food, Unit } from './model.ts'
import { validFood } from './nutrition.ts'

export type CatalogFood = Food & { catalogOrigin: CatalogOrigin }
export type CatalogScope = 'shared' | 'private'
export const catalogPageSize = 24
export type CatalogSearchPage = { foods: CatalogFood[]; total: number; approximate: boolean }
export type SearchCatalog = (
  query: string,
  scope: CatalogScope,
  offset: number,
  signal?: AbortSignal,
) => Promise<CatalogSearchPage>
export type CatalogSelection = Pick<CatalogOrigin, 'id' | 'version'>
export type CatalogWrite = { id: string; selection: CatalogSelection } & (
  | { destination: 'library' }
  | { destination: 'diary'; date: string; quantity: number; unit: Unit }
)

export class CatalogChangedError extends Error {
  constructor() {
    super('Món đã thay đổi hoặc đã được ẩn. Tải số liệu mới và xem lại trước khi lưu.')
    this.name = 'CatalogChangedError'
  }
}

export function fdcSourceUrl(sourceFoodId: string) {
  return `https://fdc.nal.usda.gov/food-details/${sourceFoodId}/nutrients`
}

function validCatalogSource(origin: CatalogOrigin) {
  if (typeof origin.sourceFoodId !== 'string' || typeof origin.sourceUrl !== 'string') return false
  if (origin.sourceProvider === 'nin')
    return (
      /^[A-Za-z0-9][A-Za-z0-9._-]{0,79}$/.test(origin.sourceFoodId) &&
      origin.sourceUrl.length <= 500 &&
      /^https:\/\/(chuyentrang\.)?viendinhduong\.vn\/[A-Za-z0-9_%./()+,=@?&;!~#-]+$/.test(
        origin.sourceUrl,
      )
    )
  return (
    (origin.sourceProvider === undefined || origin.sourceProvider === 'usda') &&
    /^[0-9]{1,16}$/.test(origin.sourceFoodId) &&
    origin.sourceUrl === fdcSourceUrl(origin.sourceFoodId)
  )
}

export function readCatalogOrigin(value: unknown): CatalogOrigin | undefined {
  if (!value || typeof value !== 'object') return
  const origin = value as CatalogOrigin
  if (
    typeof origin.id === 'string' &&
    Number.isSafeInteger(origin.version) &&
    origin.version > 0 &&
    typeof origin.name === 'string' &&
    typeof origin.variant === 'string' &&
    validCatalogSource(origin) &&
    typeof origin.sourceDescription === 'string' &&
    typeof origin.estimateNote === 'string'
  )
    return origin
}

export function catalogFoodFromRow(row: Record<string, unknown>): CatalogFood {
  const origin = readCatalogOrigin({
    id: row.id,
    version: row.version,
    name: row.name,
    variant: row.variant,
    sourceFoodId: row.source_food_id,
    sourceProvider: row.source_provider,
    sourceDescription: row.source_description,
    sourceUrl: row.source_url,
    estimateNote: row.estimate_note,
  })
  const food = {
    id: row.id,
    name: row.name,
    basisQuantity: Number(row.basis_quantity),
    basisUnit: row.basis_unit,
    servingLabel: row.serving_label ?? '',
    nutrition: row.nutrition,
    description: '',
    icon: 'leaf',
    source: 'manual',
    archived: false,
  }
  if (!origin || !validFood(food) || (food.basisUnit === 'serving' && !food.servingLabel.trim())) {
    throw new Error('Số liệu tra cứu chưa đầy đủ.')
  }
  return { ...food, catalogOrigin: origin }
}

export function catalogSearchKey(value: string) {
  return value
    .normalize('NFD')
    .replace(/[đĐ]/g, 'd')
    .toLowerCase()
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
}

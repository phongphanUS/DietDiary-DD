import seed from './nutrition-catalog-seed.json'
import {
  catalogFoodFromRow,
  catalogPageSize,
  catalogSearchKey,
  fdcSourceUrl,
  type SearchCatalog,
} from '../domain/nutrition-catalog.ts'

const foods = seed
  .filter((row) => row.published)
  .map((row) => ({
    food: catalogFoodFromRow({
      ...row,
      id: row.source_food_id,
      source_url: fdcSourceUrl(row.source_food_id),
      estimate_note: '',
      version: 1,
    }),
    nameKey: catalogSearchKey(row.name),
    searchKey: catalogSearchKey(`${row.name} ${row.variant} ${row.aliases}`),
  }))

export const searchDemoCatalog: SearchCatalog = async (query, scope, offset) => {
  const normalized = catalogSearchKey(query.slice(0, 100))
  if (scope === 'private' || (query.trim() && !normalized))
    return { foods: [], total: 0, approximate: false }
  const terms = normalized ? normalized.split(' ') : []
  const matches = foods
    .filter(({ searchKey }) =>
      terms.every((term, index) =>
        searchKey
          .split(' ')
          .some(
            (word) =>
              word === term ||
              (index === terms.length - 1 && term.length >= 3 && word.startsWith(term)),
          ),
      ),
    )
    .sort(
      (a, b) =>
        Number(b.nameKey === normalized) - Number(a.nameKey === normalized) ||
        Number(b.nameKey.startsWith(normalized)) - Number(a.nameKey.startsWith(normalized)) ||
        a.food.name.localeCompare(b.food.name, 'vi') ||
        a.food.catalogOrigin.variant.localeCompare(b.food.catalogOrigin.variant, 'vi'),
    )
  return {
    foods: matches.slice(offset, offset + catalogPageSize).map(({ food }) => food),
    total: matches.length,
    approximate: false,
  }
}

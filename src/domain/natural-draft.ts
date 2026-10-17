import {
  parseFoodDraft,
  draftItemNutrition,
  type FoodDraft,
  type FoodDraftItem,
} from '../../supabase/functions/_shared/food-draft.ts'
import type { LibraryEntryInput } from './library-sentence.ts'

export function readyLibraryItem(item: FoodDraftItem): boolean {
  return (
    item.source === 'library' &&
    Boolean(item.foodId) &&
    item.foodVersion !== null &&
    Number.isSafeInteger(item.foodVersion) &&
    item.foodVersion > 0 &&
    (!item.resolution || item.resolution.status === 'matched') &&
    item.quantity !== null &&
    item.quantity > 0 &&
    item.quantity <= 1000000 &&
    draftItemNutrition(item) !== null
  )
}
export function libraryEntriesFromDraft(
  draft: FoodDraft,
  excluded: Set<string>,
): LibraryEntryInput[] {
  const current = parseFoodDraft(draft)
  const rows = current.items.filter((item) => readyLibraryItem(item) && !excluded.has(item.id))
  if (!rows.length) throw new Error('Chọn ít nhất một món thư viện đã đủ thông tin.')
  return rows.map((item) => ({
    id: item.id,
    foodId: item.foodId!,
    foodVersion: item.foodVersion!,
    quantity: item.quantity!,
    date: current.date,
  }))
}
export function editDraftItem(
  draft: FoodDraft,
  id: string,
  patch: Partial<Pick<FoodDraftItem, 'quantity' | 'unit'>>,
) {
  if (!draft.items.some((item) => item.id === id)) throw new Error('Dòng không còn trong bản nháp.')
  return parseFoodDraft({
    ...draft,
    items: draft.items.map((item) => {
      if (item.id !== id) return item
      const next = { ...item, ...patch }
      if (patch.unit !== undefined && patch.unit !== item.unit) next.quantity = null
      if (next.source === 'library' && next.resolution) {
        const compatible = next.unit === next.basisUnit && next.nutrition !== null
        next.resolution = {
          ...next.resolution,
          status: compatible ? 'matched' : 'conflict',
          reason: compatible
            ? 'Dùng số liệu đã lưu trong thư viện.'
            : 'Nhập lượng đúng đơn vị cơ sở của món.',
        }
      }
      return next
    }),
  })
}

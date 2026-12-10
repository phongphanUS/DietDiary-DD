import type { Food, FoodServing } from './model.ts'

export function validServings(value: unknown): value is FoodServing[] {
  if (!Array.isArray(value) || value.length > 50) return false
  const ids = new Set<string>()
  return value.every((item) => {
    if (!item || typeof item !== 'object' || Array.isArray(item)) return false
    if (Object.keys(item).sort().join(',') !== 'id,label,quantity') return false
    if (typeof item.id !== 'string' || !/^[\w-]{1,64}$/.test(item.id) || ids.has(item.id))
      return false
    ids.add(item.id)
    return (
      typeof item.label === 'string' &&
      item.label.trim().length > 0 &&
      item.label.length <= 60 &&
      typeof item.quantity === 'number' &&
      Number.isFinite(item.quantity) &&
      item.quantity > 0 &&
      item.quantity <= 100000
    )
  })
}

export function servingQuantity(food: Food, servingId: string, count: number): number {
  const serving = food.servings?.find((item) => item.id === servingId)
  if (!serving || !Number.isFinite(count) || count <= 0)
    throw new Error('Chọn khẩu phần và số lượng hợp lệ.')
  const quantity = serving.quantity * count
  if (!Number.isFinite(quantity) || quantity <= 0 || quantity > 1000000)
    throw new Error('Lượng ăn vượt giới hạn.')
  return quantity
}

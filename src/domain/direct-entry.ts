import type { Food, Nutrition, Unit } from './model.ts'
import { scaleNutrition, validDate } from './nutrition.ts'

export const directNutrients = [
  ['kcal', 'Năng lượng (kcal)'],
  ['protein', 'Protein (g)'],
  ['carbs', 'Carbs (g)'],
  ['fat', 'Fat (g)'],
] as const satisfies ReadonlyArray<readonly [keyof Nutrition, string]>

export type DirectDraft = {
  name: string
  date: string
  basisQuantity: string
  basisUnit: Unit
  quantity: string
  nutrition: Record<keyof Nutrition, string>
}

export function parseDirectDraft(draft: DirectDraft, id: string) {
  const name = draft.name.trim()
  const basisQuantity = draft.basisUnit === 'serving' ? 1 : Number(draft.basisQuantity)
  const quantity = draft.basisUnit === 'serving' ? 1 : Number(draft.quantity)
  const errors: Partial<Record<keyof Omit<DirectDraft, 'nutrition'> | keyof Nutrition, string>> = {}
  if (!name || name.length > 100) errors.name = 'Nhập tên món từ 1 đến 100 ký tự.'
  if (!validDate(draft.date) || draft.date < '0001-01-01') errors.date = 'Chọn ngày hợp lệ.'
  if (!['g', 'ml', 'serving'].includes(draft.basisUnit)) errors.basisUnit = 'Chọn đơn vị hợp lệ.'
  if (!(basisQuantity > 0 && basisQuantity <= 1000000))
    errors.basisQuantity = 'Nhập lượng cơ sở lớn hơn 0 và tối đa 1.000.000.'
  if (!(quantity > 0 && quantity <= 1000000))
    errors.quantity = 'Nhập lượng đã ăn lớn hơn 0 và tối đa 1.000.000.'

  const nutrition: Nutrition = { kcal: 0, protein: 0, carbs: 0, fat: 0 }
  for (const [key] of directNutrients) {
    const raw = draft.nutrition[key].trim()
    const value = Number(raw)
    if (!raw) errors[key] = 'Nhập số liệu. Điền 0 nếu chỉ tiêu này bằng 0.'
    else if (!(value >= 0 && value <= 1000000000)) errors[key] = 'Nhập số từ 0 đến 1 tỷ.'
    else nutrition[key] = value
  }
  if (Object.keys(errors).length) return { errors }
  const food: Food = {
    id,
    name,
    basisQuantity,
    basisUnit: draft.basisUnit,
    servingLabel: draft.basisUnit === 'serving' ? 'Phần đã ăn' : '',
    nutrition,
    description: '',
    icon: 'leaf',
    source: 'manual',
    archived: false,
  }
  try {
    const preview = scaleNutrition(food, quantity)
    return { errors, food, quantity, preview }
  } catch {
    errors.quantity = 'Lượng đã ăn vượt giới hạn tính toán.'
    return { errors }
  }
}

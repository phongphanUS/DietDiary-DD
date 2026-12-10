import type { AppState, DailyTarget, DiaryEntry, Food, Nutrition } from './model.ts'
import { validDemoPhoto, validPhotoPath } from './photo.ts'
import { validServings } from './servings.ts'

export const ZERO: Nutrition = { kcal: 0, protein: 0, carbs: 0, fat: 0 }
export const NUTRIENT_KEYS = ['kcal', 'protein', 'carbs', 'fat'] as const

export function validNutrition(value: unknown): value is Nutrition {
  if (!value || typeof value !== 'object') return false
  return NUTRIENT_KEYS.every((key) => {
    const number = (value as Record<string, unknown>)[key]
    return typeof number === 'number' && Number.isFinite(number) && number >= 0
  })
}

export function derivedKcal(n: Pick<Nutrition, 'protein' | 'carbs' | 'fat'>): number {
  if (![n.protein, n.carbs, n.fat].every((v) => Number.isFinite(v) && v >= 0)) {
    throw new Error('Macro phải là số hữu hạn, không âm.')
  }
  return 4 * n.protein + 4 * n.carbs + 9 * n.fat
}

export function scaleNutrition(food: Food, quantity: number): Nutrition {
  if (
    !validNutrition(food.nutrition) ||
    !Number.isFinite(food.basisQuantity) ||
    food.basisQuantity <= 0 ||
    !Number.isFinite(quantity) ||
    quantity <= 0
  ) {
    throw new Error('Lượng món và cơ sở dinh dưỡng phải lớn hơn 0.')
  }
  const factor = quantity / food.basisQuantity
  const result = Object.fromEntries(
    NUTRIENT_KEYS.map((key) => [key, food.nutrition[key] * factor]),
  ) as Nutrition
  if (!validNutrition(result)) throw new Error('Lượng món vượt giới hạn tính toán.')
  return result
}

export function dayTotal(entries: DiaryEntry[], date: string): Nutrition {
  return entries
    .filter((e) => e.date === date)
    .reduce(
      (total, entry) => {
        const n = scaleNutrition(entry.snapshot, entry.quantity)
        return Object.fromEntries(
          NUTRIENT_KEYS.map((key) => [key, total[key] + n[key]]),
        ) as Nutrition
      },
      { ...ZERO },
    )
}

export function targetForDate(targets: DailyTarget[], date: string): DailyTarget | undefined {
  return targets
    .filter((t) => t.effectiveFrom <= date)
    .sort((a, b) => b.effectiveFrom.localeCompare(a.effectiveFrom))[0]
}

export function localDate(now = new Date(), timeZone = 'Asia/Ho_Chi_Minh'): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now)
  const part = (type: string) => parts.find((p) => p.type === type)?.value
  return `${part('year')}-${part('month')}-${part('day')}`
}

export function shiftDate(date: string, days: number): string {
  const value = new Date(`${date}T12:00:00Z`)
  value.setUTCDate(value.getUTCDate() + days)
  return value.toISOString().slice(0, 10)
}

export function makeEntry(
  food: Food,
  quantity: number,
  date: string,
  id: string,
  now = new Date(),
): DiaryEntry {
  scaleNutrition(food, quantity)
  if (!validDate(date)) throw new Error('Ngày nhật ký không hợp lệ.')
  const snapshot = structuredClone(food)
  delete snapshot.photoPath
  delete snapshot.photoDataUrl
  return { id, date, quantity, snapshot, createdAt: now.toISOString() }
}

export function validDate(value: unknown): value is string {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const date = new Date(`${value}T12:00:00Z`)
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value
}

export function validFood(value: unknown): value is Food {
  if (!value || typeof value !== 'object') return false
  const v = value as Food
  return (
    typeof v.id === 'string' &&
    typeof v.name === 'string' &&
    v.name.trim().length > 0 &&
    Number.isFinite(v.basisQuantity) &&
    v.basisQuantity > 0 &&
    ['g', 'ml', 'serving'].includes(v.basisUnit) &&
    typeof v.servingLabel === 'string' &&
    validNutrition(v.nutrition) &&
    typeof v.description === 'string' &&
    (v.servings === undefined || validServings(v.servings)) &&
    ['egg', 'noodles', 'meat', 'bun', 'milk', 'leaf'].includes(v.icon) &&
    ['sample', 'manual', 'estimate-demo'].includes(v.source) &&
    typeof v.archived === 'boolean' &&
    (v.photoPath == null || validPhotoPath(v.photoPath)) &&
    (v.photoDataUrl === undefined || validDemoPhoto(v.photoDataUrl))
  )
}

export function validState(value: unknown): value is AppState {
  if (!value || typeof value !== 'object') return false
  const v = value as AppState
  return (
    v.version === 1 &&
    Array.isArray(v.foods) &&
    v.foods.every(validFood) &&
    Array.isArray(v.entries) &&
    v.entries.every(
      (e) =>
        e &&
        typeof e.id === 'string' &&
        (e.foodId == null || typeof e.foodId === 'string') &&
        validDate(e.date) &&
        Number.isFinite(e.quantity) &&
        e.quantity > 0 &&
        validFood(e.snapshot) &&
        typeof e.createdAt === 'string' &&
        entryCanCalculate(e),
    ) &&
    Array.isArray(v.targets) &&
    v.targets.every(
      (t) =>
        t &&
        typeof t.id === 'string' &&
        validDate(t.effectiveFrom) &&
        validNutrition(t.nutrition) &&
        ['derived', 'explicit'].includes(t.kcalMode),
    )
  )
}

function entryCanCalculate(entry: DiaryEntry): boolean {
  try {
    scaleNutrition(entry.snapshot, entry.quantity)
    return true
  } catch {
    return false
  }
}

export function eggDemo(count: number, weightWithShell: number, oil: number): Nutrition {
  if (
    ![count, weightWithShell].every((v) => Number.isFinite(v) && v > 0) ||
    !Number.isFinite(oil) ||
    oil < 0
  ) {
    throw new Error('Kiểm tra lại lượng trứng và dầu.')
  }
  const factor = (count * weightWithShell * 0.88) / 100
  return {
    kcal: 143 * factor + oil * 9,
    protein: 12.56 * factor,
    carbs: 0.72 * factor,
    fat: 9.51 * factor + oil,
  }
}

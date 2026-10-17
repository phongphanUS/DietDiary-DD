export type Unit = 'g' | 'ml' | 'serving'
export type Nutrition = { kcal: number; protein: number; carbs: number; fat: number }
export type Food = {
  id: string
  name: string
  basisQuantity: number
  basisUnit: Unit
  servingLabel: string
  nutrition: Nutrition
  description: string
  icon: 'egg' | 'noodles' | 'meat' | 'bun' | 'milk' | 'leaf'
  source: 'sample' | 'manual' | 'estimate-demo'
  archived: boolean
  photoPath?: string | null
  photoDataUrl?: string
}
export type DiaryEntry = {
  id: string
  date: string
  quantity: number
  snapshot: Food
  createdAt: string
}
export type DailyTarget = {
  id: string
  effectiveFrom: string
  nutrition: Nutrition
  kcalMode: 'derived' | 'explicit'
}
export type AppState = {
  version: 1
  foods: Food[]
  entries: DiaryEntry[]
  targets: DailyTarget[]
}

export type Unit = 'g' | 'ml' | 'serving'
export type Nutrition = { kcal: number; protein: number; carbs: number; fat: number }
// quantity uses the Food basis unit; never assumes g = ml.
export type FoodServing = { id: string; label: string; quantity: number }
export type CatalogOrigin = {
  id: string
  version: number
  name: string
  variant: string
  sourceFoodId: string
  sourceProvider?: 'usda' | 'nin'
  sourceUrl: string
  sourceDescription: string
  estimateNote: string
}
export type Food = {
  id: string
  name: string
  basisQuantity: number
  basisUnit: Unit
  servingLabel: string
  nutrition: Nutrition
  description: string
  servings?: FoodServing[]
  icon: 'egg' | 'noodles' | 'meat' | 'bun' | 'milk' | 'leaf'
  source: 'sample' | 'manual' | 'estimate-demo'
  archived: boolean
  photoPath?: string | null
  photoDataUrl?: string
  catalogOrigin?: CatalogOrigin
}
export type DiaryEntry = {
  id: string
  // Older local entries use snapshot.id as the library link.
  foodId?: string | null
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

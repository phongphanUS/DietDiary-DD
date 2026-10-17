import type { AppState, Food } from '../domain/model.ts'
import { makeEntry } from '../domain/nutrition.ts'

export function sampleState(today: string): AppState {
  const foods: Food[] = [
    {
      id: 'sample-eggs',
      name: 'Trứng chiên',
      basisQuantity: 1,
      basisUnit: 'serving',
      servingLabel: 'phần',
      nutrition: { kcal: 278.76, protein: 16.5792, carbs: 0.9504, fat: 22.5532 },
      description: '3 trứng 50 g cả vỏ · giả định ăn 10 g dầu',
      icon: 'egg',
      source: 'sample',
      archived: false,
    },
    {
      id: 'sample-noodles',
      name: 'Mì trứng',
      basisQuantity: 100,
      basisUnit: 'g',
      servingLabel: '',
      nutrition: { kcal: 365, protein: 12.5, carbs: 70, fat: 4 },
      description: 'Mì khô, chưa nấu · số liệu minh họa giao diện',
      icon: 'noodles',
      source: 'sample',
      archived: false,
    },
    {
      id: 'sample-ham',
      name: 'Ham',
      basisQuantity: 100,
      basisUnit: 'g',
      servingLabel: '',
      nutrition: { kcal: 145, protein: 18, carbs: 3, fat: 6 },
      description: 'Thịt nguội · số liệu minh họa giao diện',
      icon: 'meat',
      source: 'sample',
      archived: false,
    },
    {
      id: 'sample-bun',
      name: 'Bánh bao thịt heo',
      basisQuantity: 1,
      basisUnit: 'serving',
      servingLabel: 'cái',
      nutrition: { kcal: 360.45, protein: 13.422, carbs: 46.2272, fat: 12.9027 },
      description: '2 trứng cút · công thức đại diện, không phải số liệu FamilyMart',
      icon: 'bun',
      source: 'sample',
      archived: false,
    },
    {
      id: 'sample-milk',
      name: 'Sữa tươi không đường',
      basisQuantity: 100,
      basisUnit: 'ml',
      servingLabel: '',
      nutrition: { kcal: 61, protein: 3.2, carbs: 4.8, fat: 3.3 },
      description: 'Số liệu minh họa, chưa xác định nhãn sản phẩm',
      icon: 'milk',
      source: 'sample',
      archived: false,
    },
  ]
  return {
    version: 1,
    foods,
    entries: [
      makeEntry(foods[0], 1, today, 'sample-entry-1'),
      makeEntry(foods[1], 100, today, 'sample-entry-2'),
      makeEntry(foods[2], 70, today, 'sample-entry-3'),
      makeEntry(foods[3], 1, today, 'sample-entry-4'),
    ],
    targets: [
      {
        id: 'sample-target',
        effectiveFrom: today,
        nutrition: { kcal: 2000, protein: 125, carbs: 240, fat: 60 },
        kcalMode: 'derived',
      },
    ],
  }
}

export const EMPTY_STATE: AppState = { version: 1, foods: [], entries: [], targets: [] }

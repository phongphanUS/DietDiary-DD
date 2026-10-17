export const MACRO_METHOD_VERSION = 'dietdiary-bodyweight-v2'

// Product presets selected by the project owner; not a universal nutrition standard.
export const MACRO_PRESETS = {
  lose: { proteinPerKg: 1.8, fatPerKg: 0.85 },
  maintain: { proteinPerKg: 1.8, fatPerKg: 1 },
  gain: { proteinPerKg: 1.9, fatPerKg: 1 },
} as const

export function calculateMacros(input: {
  goal: keyof typeof MACRO_PRESETS
  weightKg: number
  targetKcal: number
}) {
  const { goal, weightKg, targetKcal } = input
  if (!Object.hasOwn(MACRO_PRESETS, goal)) throw new Error('Chọn mục tiêu cân nặng.')
  if (!Number.isFinite(weightKg) || weightKg < 10 || weightKg > 500)
    throw new Error('Cân nặng phải từ 10 đến 500 kg.')
  if (!Number.isFinite(targetKcal) || targetKcal < 1 || targetKcal > 100000)
    throw new Error('Calories mục tiêu phải từ 1 đến 100000 kcal.')
  const preset = MACRO_PRESETS[goal]
  const protein = weightKg * preset.proteinPerKg
  const fat = weightKg * preset.fatPerKg
  const minimumKcal = protein * 4 + fat * 9
  if (targetKcal < minimumKcal)
    throw new Error(
      `Calories mục tiêu không đủ cho protein và fat theo công thức này (cần ít nhất ${Math.ceil(minimumKcal)} kcal). Tăng calories mục tiêu hoặc nhập macro thủ công.`,
    )
  return { kcal: targetKcal, protein, fat, carbs: (targetKcal - minimumKcal) / 4 }
}

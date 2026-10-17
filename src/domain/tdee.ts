// Mifflin–St Jeor simplified REE, PMID 2305711. Activity factors are
// conventional calculator presets, separate from the original REE equation.
export const ACTIVITY_LEVELS = [
  { id: 'sedentary', factor: 1.2, label: 'Ít vận động — ít hoặc không tập' },
  { id: 'light', factor: 1.375, label: 'Nhẹ — tập 1–3 ngày/tuần' },
  { id: 'moderate', factor: 1.55, label: 'Vừa — tập 3–5 ngày/tuần' },
  { id: 'active', factor: 1.725, label: 'Nhiều — tập nặng 6–7 ngày/tuần' },
  { id: 'very-active', factor: 1.9, label: 'Rất nhiều — lao động nặng kèm tập luyện' },
] as const

export type TdeeInput = {
  age: number
  heightCm: number
  weightKg: number
  sex: 'male' | 'female'
  activity: string
  goal: 'maintain' | 'lose' | 'gain'
  adjustmentKcal: number
}

export function calculateTdee(input: TdeeInput) {
  const { age, heightCm, weightKg, sex, goal, adjustmentKcal } = input
  const activity = ACTIVITY_LEVELS.find((level) => level.id === input.activity)
  if (!Number.isInteger(age) || age < 18 || age > 120)
    throw new Error('Tuổi phải là số nguyên từ 18 đến 120.')
  if (!Number.isFinite(heightCm) || heightCm < 50 || heightCm > 300)
    throw new Error('Chiều cao phải từ 50 đến 300 cm.')
  if (!Number.isFinite(weightKg) || weightKg < 10 || weightKg > 500)
    throw new Error('Cân nặng phải từ 10 đến 500 kg.')
  if (sex !== 'male' && sex !== 'female') throw new Error('Chọn giới tính dùng trong công thức.')
  if (!activity) throw new Error('Chọn mức vận động.')
  if (!['maintain', 'lose', 'gain'].includes(goal)) throw new Error('Chọn mục tiêu cân nặng.')
  if (!Number.isFinite(adjustmentKcal) || adjustmentKcal < 0 || adjustmentKcal > 100000)
    throw new Error('Mức điều chỉnh calories phải là số không âm hợp lệ.')
  const restingKcal = 10 * weightKg + 6.25 * heightCm - 5 * age + (sex === 'male' ? 5 : -161)
  if (restingKcal <= 0)
    throw new Error('Thông tin cơ thể cho kết quả không hợp lệ. Kiểm tra lại số liệu.')
  const tdeeKcal = restingKcal * activity.factor
  const delta = goal === 'maintain' ? 0 : goal === 'lose' ? -adjustmentKcal : adjustmentKcal
  const targetKcal = tdeeKcal + delta
  if (targetKcal < 1)
    throw new Error('Calories mục tiêu phải lớn hơn 0. Giảm mức điều chỉnh đã nhập.')
  if (targetKcal > 100000)
    throw new Error('Calories mục tiêu vượt giới hạn nhập. Kiểm tra mức điều chỉnh.')
  return { restingKcal, tdeeKcal, targetKcal, factor: activity.factor, delta }
}

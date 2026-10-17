import type { AppState } from '../domain/model.ts'
import { validState } from '../domain/nutrition.ts'
import { EMPTY_STATE, sampleState } from './sample.ts'

export const STORAGE_KEY = 'dietdiary.prototype.v1'

export function loadState(today: string): { state: AppState; notice: string } {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return { state: sampleState(today), notice: '' }
    const value: unknown = JSON.parse(raw)
    if (!validState(value)) throw new Error('Dữ liệu không hợp lệ.')
    return { state: value, notice: '' }
  } catch {
    return {
      state: structuredClone(EMPTY_STATE),
      notice:
        'Không đọc được dữ liệu thử đã lưu. Bản này bắt đầu trống; dữ liệu cũ chưa bị thay đổi. Bạn có thể tải dữ liệu mẫu trong Thư viện.',
    }
  }
}

export function saveState(state: AppState): boolean {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
    return true
  } catch {
    return false
  }
}

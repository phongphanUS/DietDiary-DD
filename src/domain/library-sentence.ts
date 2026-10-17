import type { Food, Unit } from './model.ts'
import { scaleNutrition, shiftDate, validDate } from './nutrition.ts'
import {
  normalizeFoodName,
  findLibraryFoodCandidates,
  foodPreparationProblem,
} from './food-name.ts'
export { normalizeFoodName } from './food-name.ts'

export type LibraryDraftRow = {
  id: string
  name: string
  raw: string
  quantity: number | null
  unit: Unit | null
  servingWord?: string
  candidates: string[]
  foodId?: string
  selected: boolean
}
export type LibraryEntryInput = {
  id: string
  foodId: string
  quantity: number
  date: string
  foodVersion?: number
}
const numberWords: Record<string, number> = {
  mot: 1,
  hai: 2,
  ba: 3,
  bon: 4,
  tu: 4,
  nam: 5,
  sau: 6,
  bay: 7,
  tam: 8,
  chin: 9,
  muoi: 10,
  nua: 0.5,
}
const amount =
  /(\d+(?:\.\d+)?|mot|hai|ba|bon|tu|nam|sau|bay|tam|chin|muoi|nua)\s*(khau phan|kilogram|mililit|gram|gam|kg|ml|gr|lang|lit|phan|qua|cai|goi|chai|hop|ly|to|bat|chen|g|l)\b(?:\s*(ruoi))?/
const servingUnits = new Set([
  'khau phan',
  'phan',
  'qua',
  'cai',
  'goi',
  'chai',
  'hop',
  'ly',
  'to',
  'bat',
  'chen',
])
const packageUnits = new Set(['goi', 'hop', 'chai'])

export function draftFood(row: LibraryDraftRow, foods: Food[]) {
  return foods.find((food) => food.id === row.foodId && !food.archived)
}
export function draftProblem(row: LibraryDraftRow, foods: Food[]): string | undefined {
  const food = draftFood(row, foods)
  if (!food)
    return row.candidates.length > 1
      ? 'Có nhiều món gần tên. Chọn đúng món.'
      : 'Chọn món trong thư viện; bản này chưa ước tính món mới.'
  if (
    row.quantity === null ||
    !Number.isFinite(row.quantity) ||
    row.quantity <= 0 ||
    row.quantity > 1000000
  )
    return 'Nhập lượng ăn lớn hơn 0, tối đa 1000000.'
  if (!row.unit) return 'Chọn đơn vị lượng ăn.'
  if (row.unit !== food.basisUnit)
    return `Món có cơ sở ${food.basisUnit === 'serving' ? food.servingLabel : food.basisUnit}; chưa có quy đổi từ đơn vị bạn nhập.`
  if (
    row.unit === 'serving' &&
    row.servingWord &&
    !['phan', 'khau phan'].includes(row.servingWord) &&
    normalizeFoodName(food.servingLabel) !== row.servingWord
  )
    return `Khẩu phần của món là “${food.servingLabel}”; cần xác nhận lượng theo khẩu phần đó.`
  const source = normalizeFoodName(`${food.name} ${food.description}`)
  const preparation = foodPreparationProblem(row.name, source)
  if (preparation) return preparation
  try {
    scaleNutrition(food, row.quantity)
  } catch {
    return 'Lượng ăn không tính được. Kiểm tra lại món và lượng.'
  }
}

export function parseLibrarySentence(
  text: string,
  foods: Food[],
  defaultDate: string,
  today: string,
  makeId: () => string,
) {
  if (!text.trim() || text.length > 2000) throw new Error('Nhập mô tả từ 1 đến 2000 ký tự.')
  let input = text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/(\d),(\d)/g, '$1.$2')
  if (/\b(khong an|khong uong|khong phai|chua an|se an|du dinh|bo mon|xoa mon)\b/.test(input))
    throw new Error('Câu có phủ định/xóa món. Hãy sửa từng dòng hoặc chỉ nhập các món muốn ghi.')
  if (/\bhom qua\b/.test(input) && /\bhom nay\b/.test(input))
    throw new Error('Mỗi lượt ghi một ngày. Tách mô tả hôm qua và hôm nay.')
  let date = /\bhom qua\b/.test(input)
    ? shiftDate(today, -1)
    : /\bhom nay\b/.test(input)
      ? today
      : defaultDate
  const explicit = input.match(/ngay\s+(\d{1,2})\/(\d{1,2})\/(\d{4})/)
  if (explicit) {
    date = `${explicit[3]}-${explicit[2].padStart(2, '0')}-${explicit[1].padStart(2, '0')}`
    input = input.replace(explicit[0], '')
  }
  if (!validDate(date)) throw new Error('Ngày trong mô tả không hợp lệ.')
  if (/-\s*\d/.test(input)) throw new Error('Lượng ăn phải lớn hơn 0.')
  if (/\b\d{1,3}\.\d{3}\b/.test(input))
    throw new Error('Số có dấu chấm dễ nhầm hàng nghìn. Viết “1000 g” hoặc “1,5 kg” rõ ràng.')
  input = input.replace(/\b(\d+)\/(\d+)\b/g, (_match, top: string, bottom: string) => {
    if (Number(bottom) === 0) throw new Error('Phân số lượng ăn không hợp lệ.')
    return String(Number(top) / Number(bottom))
  })
  input = input.replace(/\b(hom nay|hom qua|sua thanh|doi thanh)\b/g, ' ')
  const pieces = input
    .replace(/[,;]\s*(?=(?:moi (?:goi|hop|chai)|tong(?: cong)? )\b)/g, ' ')
    .trim()
    .replace(/^(?:toi|minh)\s+(?:(?:vua|da)\s+)?(?:an|uong)\s+/, '')
    .replace(/^(?:(?:vua|da)\s+)?(?:an|uong|them|gom)\s+/, '')
    .replace(/\b(?:con|chi)\s+(?=\d|mot\b|hai\b|nua\b)/g, '')
    .replace(/\bthoi\s*$/, '')
    .split(/[,;\n+]|\b(?:va|voi)\b/)
    .map((value) => value.trim())
    .filter(Boolean)
  if (pieces.length > 30)
    throw new Error('Mỗi lượt tối đa 30 món. Tách mô tả thành các lượt nhỏ hơn.')
  const rows = pieces.map((piece): LibraryDraftRow => {
    const normalized = normalizeFoodName(piece)
    const amounts = Array.from(normalized.matchAll(new RegExp(amount.source, 'g')))
    let match = amounts[0]
    let multiplier = 1
    if (amounts.length > 1) {
      const pack = amounts[0]
      const measure = amounts[1]
      const count = (numberWords[pack[1]] ?? Number(pack[1])) + (pack[3] ? 0.5 : 0)
      if (
        amounts.length !== 2 ||
        !packageUnits.has(pack[2]) ||
        servingUnits.has(measure[2]) ||
        pack.index !== 0 ||
        count <= 0
      )
        throw new Error('Có nhiều lượng trong một dòng. Tách các món bằng “và” hoặc dấu chấm phẩy.')
      const perPackage = new RegExp('moi ' + pack[2] + '\\b').test(normalized)
      const total = /\btong(?: cong)?\s*$/.test(normalized.slice(0, measure.index))
      if (perPackage && total)
        throw new Error('Lượng vừa ghi mỗi gói vừa ghi tổng. Chọn một cách mô tả.')
      if (count !== 1 && !perPackage && !total)
        throw new Error(
          'Chưa rõ lượng mỗi gói hay tổng. Ví dụ “2 gói Oishi, mỗi gói 68g” hoặc “2 gói Oishi, tổng 136g”.',
        )
      multiplier = total ? 1 : count
      match = measure
    }
    let quantity: number | null = null
    let unit: Unit | null = null
    let servingWord: string | undefined
    if (match) {
      quantity = numberWords[match[1]] ?? Number(match[1])
      if (match[3]) quantity += 0.5
      unit = servingUnits.has(match[2])
        ? 'serving'
        : ['ml', 'mililit', 'l', 'lit'].includes(match[2])
          ? 'ml'
          : 'g'
      if (['kg', 'kilogram', 'l', 'lit'].includes(match[2])) quantity *= 1000
      if (match[2] === 'lang') quantity *= 100
      quantity *= multiplier
      if (unit === 'serving') servingWord = match[2]
    }
    const withoutAmounts = normalized.replace(new RegExp(amount.source, 'g'), ' ')
    const name = (
      amounts.length > 1
        ? withoutAmounts.replace(/\b(?:moi (?:goi|hop|chai)|tong cong|tong)\b/g, ' ')
        : withoutAmounts
    )
      .replace(/\s+/g, ' ')
      .trim()
    const candidates = findLibraryFoodCandidates(name, foods)
    const only = candidates.length === 1 ? candidates[0] : undefined
    const row: LibraryDraftRow = {
      id: makeId(),
      raw: piece,
      name,
      quantity,
      unit,
      servingWord,
      candidates: candidates.map((food) => food.id),
      foodId: only?.id,
      selected: false,
    }
    row.selected = !draftProblem(row, foods)
    return row
  })
  if (!rows.length) throw new Error('Chưa nhận ra món. Thử “150 g cơm trắng và 70 g ham”.')
  return { rows, date }
}

export function amendLibraryDraft(
  rows: LibraryDraftRow[],
  changes: LibraryDraftRow[],
  append: boolean,
) {
  if (append) return [...rows, ...changes]
  const next = [...rows]
  for (const change of changes) {
    const matches = next
      .map((row, i) => ({ row, i }))
      .filter(({ row }) =>
        change.foodId
          ? row.foodId === change.foodId
          : normalizeFoodName(row.name) === normalizeFoodName(change.name),
      )
    if (matches.length > 1)
      throw new Error('Có nhiều dòng cùng món. Sửa lượng trực tiếp trên đúng dòng.')
    if (matches.length === 1) next[matches[0].i] = { ...change, id: matches[0].row.id }
    else next.push(change)
  }
  if (next.length > 30) throw new Error('Mỗi lượt tối đa 30 món.')
  return next
}

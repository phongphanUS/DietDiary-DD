import type { Food } from './model.ts'

export const number = (value: number, digits = 1) =>
  new Intl.NumberFormat('vi-VN', { maximumFractionDigits: digits }).format(value)
export const unitLabel = (food: Food) =>
  food.basisUnit === 'serving' ? food.servingLabel || 'phần' : food.basisUnit
export const basisLabel = (food: Food) => `${number(food.basisQuantity)} ${unitLabel(food)}`

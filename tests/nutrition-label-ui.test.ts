import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'
import { registerHooks } from 'node:module'
import ts from 'typescript'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { LABEL_SOURCE } from '../supabase/functions/_shared/nutrition-label.ts'
import type { Food } from '../src/domain/model.ts'

// Offline component rendering only: no browser, localhost access, network or API.
registerHooks({
  load(url, context, next) {
    if (url.endsWith('.tsx'))
      return {
        format: 'module',
        shortCircuit: true,
        source: ts.transpileModule(readFileSync(new URL(url), 'utf8'), {
          compilerOptions: {
            jsx: ts.JsxEmit.ReactJSX,
            target: ts.ScriptTarget.ES2022,
            module: ts.ModuleKind.ESNext,
          },
        }).outputText,
      }
    return next(url, context)
  },
})
const { default: FoodEditor } = await import('../src/components/FoodEditor.tsx')
const { default: CreateFood } = await import('../src/components/CreateFood.tsx')
const { default: LabelScanner } = await import('../src/components/LabelScanner.tsx')
const noop = () => {}
const inputs = (html: string) =>
  Array.from(html.matchAll(/<input\b[^>]*>/g), (match) => match[0]).filter(
    (input) => !input.includes('type="file"'),
  )
const value = (input: string) => /\bvalue="([^"]*)"/.exec(input)?.[1]

test('label form leaves missing basis, unit and nutrients empty while preserving an explicit zero', () => {
  const html = renderToStaticMarkup(
    createElement(FoodEditor, {
      onSave: noop,
      onCancel: noop,
      prefill: {
        name: '',
        basisQuantity: null,
        basisUnit: null,
        servingLabel: '',
        description: LABEL_SOURCE,
        nutrition: { kcal: null, protein: 0, carbs: 5, fat: null },
      },
    }),
  )
  assert.deepEqual(inputs(html).map(value), ['', '', '0', '5', '', ''])
  assert.match(html, /<option value="" selected="">Chọn đơn vị trên nhãn/)
  assert.equal(inputs(html).at(-1)?.includes('required=""'), true)
})
test('label form keeps the printed non-4/4/9 kcal and missing kcal stays required when editing saved food', () => {
  const food: Food = {
    id: 'fixture-label',
    name: 'Sữa',
    basisQuantity: 100,
    basisUnit: 'ml',
    servingLabel: '',
    description: LABEL_SOURCE,
    nutrition: { kcal: 64, protein: 3, carbs: 5, fat: 3.5 },
    icon: 'milk',
    source: 'manual',
    archived: false,
  }
  const html = renderToStaticMarkup(
    createElement(FoodEditor, { initial: food, onSave: noop, onCancel: noop }),
  )
  assert.equal(value(inputs(html).at(-1)!), '64')
  assert.equal(inputs(html).at(-1)?.includes('required=""'), true)
  assert.match(html, /không tự thay bằng số tính từ macro/)
})
test('ordinary manual entry retains its 100 g default and optional kcal behavior', () => {
  const html = renderToStaticMarkup(createElement(FoodEditor, { onSave: noop, onCancel: noop }))
  assert.equal(value(inputs(html)[1]), '100')
  assert.equal(inputs(html).at(-1)?.includes('required=""'), false)
})
test('create food exposes a separate label option without replacing manual and unknown-macro entry', () => {
  const html = renderToStaticMarkup(createElement(CreateFood, { onSave: noop, onBack: noop }))
  assert.match(html, /Chụp nhãn/)
  assert.match(html, /Tôi đã biết macro/)
  assert.match(html, /Tôi chưa biết macro/)
})
test('label capture uses the Capacitor-compatible image capture input and demo cannot call a paid model', () => {
  const html = renderToStaticMarkup(createElement(LabelScanner, { onSave: noop, onCancel: noop }))
  assert.match(html, /accept="image\/\*" capture="environment"/)
  assert.match(html, /Bản demo không gọi API/)
  assert.match(html, /20 lượt\/ngày/)
  assert.match(html, /600 lượt\/tháng/)
  assert.match(html, /disabled=""[^>]*>.*?Đọc nhãn/s)
})

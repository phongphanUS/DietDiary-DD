import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'
import { registerHooks } from 'node:module'
import ts from 'typescript'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { LABEL_SOURCE } from '../supabase/functions/_shared/nutrition-label.ts'
import { cleanFoodDescription, LEGACY_LABEL_DESCRIPTION } from '../src/domain/food-description.ts'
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

test('scanner description cleanup removes generated text and preserves personal notes', () => {
  assert.equal(cleanFoodDescription(LEGACY_LABEL_DESCRIPTION), '')
  assert.equal(cleanFoodDescription(`${LEGACY_LABEL_DESCRIPTION}\nGói 85 g`), 'Gói 85 g')
  assert.equal(cleanFoodDescription('Nhãn tôi tự nhập · Luna'), 'Nhãn tôi tự nhập · Luna')
})

test('editing cleaned food preserves source kcal and cannot silently derive a replacement', () => {
  const html = renderToStaticMarkup(
    createElement(FoodEditor, {
      initial: {
        id: 'clean-label',
        name: 'Sữa',
        basisQuantity: 100,
        basisUnit: 'ml',
        servingLabel: '',
        description: '',
        nutrition: { kcal: 64, protein: 3, carbs: 5, fat: 3.5 },
        icon: 'milk',
        source: 'manual',
        archived: false,
      },
      onSave: noop,
      onCancel: noop,
    }),
  )
  assert.equal(value(inputs(html).at(-1)!), '64')
  assert.equal(inputs(html).at(-1)?.includes('required=""'), true)
  assert.match(html, /<textarea[^>]*><\/textarea>/)
})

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
test('create food exposes manual entry, label scanning and the estimate example', () => {
  const html = renderToStaticMarkup(createElement(CreateFood, { onSave: noop, onBack: noop }))
  assert.match(html, /aria-pressed="true"[^>]*>.*Nhập thủ công/)
  assert.match(html, /Quét nhãn/)
  assert.match(html, /Ví dụ ước tính/)
})
test('label capture uses the Capacitor-compatible image capture input and demo cannot call a paid model', () => {
  const html = renderToStaticMarkup(createElement(LabelScanner, { onSave: noop, onCancel: noop }))
  assert.match(html, /accept="image\/\*" capture="environment"/)
  assert.match(html, /Bản demo không gọi API/)
  assert.match(html, /20 lượt\/ngày/)
  assert.match(html, /600 lượt\/tháng/)
  assert.match(html, /disabled=""[^>]*>.*?Đọc nhãn/s)
})

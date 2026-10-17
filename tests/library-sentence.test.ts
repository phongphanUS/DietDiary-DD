import assert from 'node:assert/strict'
import test from 'node:test'
import type { Food } from '../src/domain/model.ts'
import {
  amendLibraryDraft,
  draftProblem,
  parseLibrarySentence,
} from '../src/domain/library-sentence.ts'
import { scaleNutrition } from '../src/domain/nutrition.ts'

function fixture(
  id: string,
  name: string,
  unit: Food['basisUnit'] = 'g',
  description = '',
  servingLabel = '',
): Food {
  return {
    id,
    name,
    basisQuantity: unit === 'serving' ? 1 : 100,
    basisUnit: unit,
    servingLabel,
    nutrition: { kcal: 200, protein: 10, carbs: 20, fat: 8 },
    description,
    icon: 'leaf',
    source: 'manual',
    archived: false,
  }
}
const foods = [
  fixture('rice', 'Cơm trắng', 'g', 'Chín'),
  fixture('ham', 'Ham'),
  fixture('noodles', 'Mì trứng sống'),
  fixture('milk', 'Sữa tươi', 'ml'),
  fixture('milk2', 'Sữa không đường', 'ml'),
  fixture('egg', 'Trứng gà', 'serving', '', 'quả'),
]
let nextId = 0
function parse(text: string, library = foods) {
  return parseLibrarySentence(text, library, '2026-10-14', '2026-10-14', () => `draft-${++nextId}`)
}
for (const [sentence, foodId, quantity, unit] of [
  ['150 g cơm trắng', 'rice', 150, 'g'],
  ['Cơm trắng 150g', 'rice', 150, 'g'],
  ['Tôi đã ăn 100 g mì trứng sống', 'noodles', 100, 'g'],
  ['ham 70 gram', 'ham', 70, 'g'],
  ['0,15 kg cơm trắng', 'rice', 150, 'g'],
  ['Một lạng rưỡi cơm trắng', 'rice', 150, 'g'],
  ['Hai lạng ham', 'ham', 200, 'g'],
  ['Nửa lít sữa tươi', 'milk', 500, 'ml'],
  ['1/2 lít sữa tươi', 'milk', 500, 'ml'],
  ['1,5 lít sữa tươi', 'milk', 1500, 'ml'],
  ['250 ml sữa tươi', 'milk', 250, 'ml'],
  ['Hai quả trứng gà', 'egg', 2, 'serving'],
  ['Trứng gà 3 quả', 'egg', 3, 'serving'],
  ['150g com trang', 'rice', 150, 'g'],
] as const)
  test(`library sentence: ${sentence}`, () => {
    const row = parse(sentence).rows[0]
    assert.equal(row.foodId, foodId)
    assert.equal(row.quantity, quantity)
    assert.equal(row.unit, unit)
    assert.equal(draftProblem(row, foods), undefined)
    assert.equal(row.selected, true)
  })
test('multiple foods split and calculate independently from supplied library values', () => {
  const result = parse('100 g mì trứng sống và 70 g ham; 250 ml sữa tươi')
  assert.equal(result.rows.length, 3)
  assert.equal(new Set(result.rows.map((row) => row.id)).size, 3)
  assert.deepEqual(
    result.rows.map(
      (row) => scaleNutrition(foods.find((food) => food.id === row.foodId)!, row.quantity!).kcal,
    ),
    [200, 140, 500],
  )
})
test('ambiguous names, unknown foods and missing quantity are not auto-selected', () => {
  for (const sentence of ['200 ml sữa', '150 g bánh bao', 'ham']) {
    const row = parse(sentence).rows[0]
    assert.ok(draftProblem(row, foods))
    assert.equal(row.selected, false)
  }
  assert.equal(parse('200 ml sữa').rows[0].candidates.length, 2)
})
test('never convert g/ml or arbitrary serving labels silently', () => {
  for (const sentence of ['200 g sữa tươi', '2 cái trứng gà', '1 phần cơm trắng'])
    assert.ok(draftProblem(parse(sentence).rows[0], foods))
})
test('raw/cooked mismatch is blocked and archived food is not matched', () => {
  assert.match(draftProblem(parse('150 g cơm trắng sống').rows[0], foods)!, /sống.*chín/)
  assert.equal(
    parse(
      '70 g ham',
      foods.map((food) => ({ ...food, archived: food.id === 'ham' })),
    ).rows[0].foodId,
    undefined,
  )
})
test('date phrases resolve against local today and invalid/mixed days are rejected', () => {
  assert.equal(parse('Hôm qua tôi ăn 150 g cơm trắng').date, '2026-10-13')
  assert.equal(parse('Ngày 12/10/2026 ăn 70 g ham').date, '2026-10-12')
  assert.throws(() => parse('Ngày 31/02/2026 ăn 70 g ham'), /Ngày/)
  assert.throws(() => parse('Hôm qua 70 g ham và hôm nay 100 g cơm trắng'), /một ngày/)
})
test('negative intent, zero division, oversized text/batch and invalid amounts are guarded', () => {
  for (const sentence of [
    'không ăn 70 g ham',
    '-50 g ham',
    '1.000 g ham',
    'chưa ăn 70 g ham',
    '100 g ham 50 g cơm trắng',
    '1/0 lít sữa tươi',
    'x'.repeat(2001),
    Array(31).fill('1 g ham').join(';'),
  ])
    assert.throws(() => parse(sentence))
  assert.ok(draftProblem(parse('0 g ham').rows[0], foods))
})

test('prefix cleanup preserves food words such as garlic and milk', () => {
  const library = [...foods, fixture('garlic', 'Tỏi')]
  assert.equal(parse('10 g tỏi', library).rows[0].foodId, 'garlic')
  assert.equal(parse('Tôi ăn 250 ml sữa tươi', library).rows[0].foodId, 'milk')
})

test('additional ingredients are not silently treated as the simpler library food', () => {
  const row = parse('150 g cơm trắng thêm gà').rows[0]
  assert.equal(row.foodId, undefined)
  assert.equal(row.selected, false)
  assert.ok(draftProblem(row, foods))
})
test('correction updates one row retaining ID; explicit append creates another row', () => {
  const draft = parse('100 g mì trứng sống và 70 g ham').rows
  const corrected = amendLibraryDraft(draft, parse('Ham sửa thành 50 g').rows, false)
  assert.equal(corrected.length, 2)
  assert.equal(corrected[1].id, draft[1].id)
  assert.equal(corrected[1].quantity, 50)
  assert.equal(corrected[0].quantity, 100)
  const appended = amendLibraryDraft(corrected, parse('250 ml sữa tươi').rows, true)
  assert.equal(appended.length, 3)
  assert.throws(
    () => amendLibraryDraft([...draft, draft[1]], parse('50 g ham').rows, false),
    /nhiều dòng/,
  )
})

function screenshotLibrary(): Food[] {
  return [
    {
      ...fixture('snack', 'Oishi Bí đỏ màu cam'),
      basisQuantity: 30,
      nutrition: { kcal: 147, protein: 2, carbs: 19, fat: 7 },
    },
    {
      ...fixture('chicken', 'Phi lê đùi tỏi không da sống'),
      nutrition: { kcal: 112, protein: 19, carbs: 0, fat: 4 },
    },
  ]
}
test('regression ảnh người dùng: bao gói, tên không dấu/đảo từ và số liệu đúng thư viện', () => {
  const library = screenshotLibrary()
  const result = parse('1 goi oishi bi do 68g; 500g dui toi ga phi le khong da', library)
  assert.deepEqual(
    result.rows.map((row) => [row.foodId, row.quantity, row.unit, row.selected]),
    [
      ['snack', 68, 'g', true],
      ['chicken', 500, 'g', true],
    ],
  )
  const values = result.rows.map((row) =>
    scaleNutrition(library.find((food) => food.id === row.foodId)!, row.quantity!),
  )
  assert.ok(Math.abs(values[0].kcal - 333.2) < 1e-9)
  assert.equal(values[1].kcal, 560)
  assert.equal(values[1].protein, 95)
  assert.ok(Math.abs(values.reduce((sum, value) => sum + value.kcal, 0) - 893.2) < 1e-9)
  assert.equal(library[0].basisQuantity, 30)
})
test('phi lê/file/phile và thứ tự từ đều đối chiếu cùng bản ghi', () => {
  for (const sentence of [
    '500g đùi tỏi gà phi lê không da',
    'Phi lê đùi tỏi không da sống 500g',
    '500g phile dui toi khong da',
    '500g dui toi file khong da song',
  ]) {
    const row = parse(sentence, screenshotLibrary()).rows[0]
    assert.equal(row.foodId, 'chicken', sentence)
    assert.equal(row.selected, true, sentence)
  }
})
test('bao gói dùng lượng mỗi gói hoặc tổng rõ ràng, không coi cơ sở 30g là một gói', () => {
  const library = screenshotLibrary()
  for (const sentence of [
    '2 gói Oishi bí đỏ, mỗi gói 68g',
    'hai gói Oishi bí đỏ; mỗi gói 68g',
    '2 gói Oishi bí đỏ, tổng 136g',
    '2 gói Oishi bí đỏ, tổng cộng 136g',
  ]) {
    const rows = parse(sentence, library).rows
    assert.equal(rows.length, 1, sentence)
    assert.equal(rows[0].foodId, 'snack', sentence)
    assert.equal(rows[0].quantity, 136, sentence)
    assert.equal(rows[0].selected, true, sentence)
  }
  assert.throws(() => parse('2 gói Oishi bí đỏ 68g', library), /mỗi gói hay tổng/)
  assert.equal(parse('1 gói Oishi bí đỏ', library).rows[0].selected, false)
})
test('nhiều biến thể giữ lựa chọn; màu, không da và loài khác không bị bỏ qua', () => {
  const library = [
    ...screenshotLibrary(),
    fixture('snack2', 'Oishi bí đỏ màu xanh'),
    fixture('skin', 'Phi lê đùi tỏi có da sống'),
    fixture('duck', 'Phi lê đùi tỏi vịt không da sống'),
  ]
  const vague = parse('1 gói Oishi bí đỏ 68g', library).rows[0]
  assert.equal(vague.foodId, undefined)
  assert.deepEqual(vague.candidates, ['snack', 'snack2'])
  const explicit = parse('68g bí đỏ Oishi màu cam', library).rows[0]
  assert.equal(explicit.foodId, 'snack')
  assert.equal(parse('68g Oishi bí đỏ màu đỏ', library).rows[0].foodId, undefined)
  const chicken = parse('500g dui toi ga phi le khong da', library).rows[0]
  assert.equal(chicken.foodId, 'chicken')
  assert.equal(
    parse('500g đùi tỏi vịt phi lê không da', screenshotLibrary()).rows[0].foodId,
    undefined,
  )
})
test('sống/chín/nấu cụ thể phân biệt dù tên đảo thứ tự; xung đột hoặc thiếu trạng thái chặn ghi', () => {
  const library = [...screenshotLibrary(), fixture('cooked', 'Đùi tỏi phi lê không da chín')]
  for (const [text, id] of [
    ['500g dui toi ga phi le khong da song', 'chicken'],
    ['500g dui toi ga phi le khong da chin', 'cooked'],
  ]) {
    const row = parse(text, library).rows[0]
    assert.equal(row.foodId, id)
    assert.equal(row.selected, true)
  }
  assert.equal(parse('500g dui toi ga phi le khong da', library).rows[0].selected, false)
  for (const text of [
    '500g dui toi ga phi le khong da chin',
    '500g dui toi ga phi le khong da chien',
  ])
    assert.equal(parse(text, screenshotLibrary()).rows[0].selected, false)
  assert.equal(parse('70g ham chín', foods).rows[0].selected, false)
})
test('không nhận món thêm nguyên liệu/lạ là cùng món và không khớp một phần từ', () => {
  for (const sentence of [
    '68g Oishi bí đỏ thêm phô mai',
    '68g Oish bí đỏ',
    '500g đùi tỏi gà phi lê không da thêm dầu',
  ])
    assert.equal(parse(sentence, screenshotLibrary()).rows[0].selected, false, sentence)
})
test('sửa bằng tên đảo từ giữ dòng đã chọn, không thêm món hoặc ghi nhật ký tự động', () => {
  const library = screenshotLibrary()
  const original = parse('500g dui toi ga phi le khong da', library).rows
  const changed = amendLibraryDraft(
    original,
    parse('Phi lê đùi tỏi không da sửa thành 300g', library).rows,
    false,
  )
  assert.equal(changed.length, 1)
  assert.equal(changed[0].id, original[0].id)
  assert.equal(changed[0].quantity, 300)
})

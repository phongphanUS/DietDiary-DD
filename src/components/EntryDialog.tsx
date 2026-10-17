import { newId } from '../domain/id.ts'
import { useState } from 'react'
import type { FormEvent } from 'react'
import { BookOpen, Check, Search } from 'lucide-react'
import type { DiaryEntry, Food } from '../domain/model.ts'
import { localDate, scaleNutrition, validDate, ZERO } from '../domain/nutrition.ts'
import { Empty, FoodIcon, MacroValues, Modal } from './common.tsx'
import { number, unitLabel } from '../domain/format.ts'
import NaturalFoodDraft from './NaturalFoodDraft.tsx'
import type { LibraryEntryInput } from '../domain/library-sentence.ts'
import type { AnalyzeFoodDraft } from '../../supabase/functions/_shared/food-draft.ts'

export default function EntryDialog({
  foods,
  date,
  initialFood,
  entry,
  onSave,
  onSaveBatch,
  analyze,
  onCreate,
  onClose,
}: {
  foods: Food[]
  date: string
  initialFood?: Food
  entry?: DiaryEntry
  onSave: (food: Food, quantity: number, date: string, entryId?: string) => void
  onSaveBatch: (items: LibraryEntryInput[]) => Promise<boolean>
  analyze?: AnalyzeFoodDraft
  onCreate: () => void
  onClose: () => void
}) {
  const [draftId] = useState(() => entry?.id ?? newId())
  const [food, setFood] = useState<Food | undefined>(entry?.snapshot ?? initialFood)
  const [query, setQuery] = useState('')
  const [quantity, setQuantity] = useState(
    String(entry?.quantity ?? initialFood?.basisQuantity ?? ''),
  )
  const [selectedDate, setSelectedDate] = useState(entry?.date ?? date)
  const [error, setError] = useState('')
  const [mode, setMode] = useState<'library' | 'describe'>('library')
  const validAmount =
    !!food &&
    Number.isFinite(Number(quantity)) &&
    Number(quantity) > 0 &&
    Number(quantity) <= 100000
  const nutrition = validAmount ? scaleNutrition(food, Number(quantity)) : ZERO
  const filtered = foods.filter(
    (f) => !f.archived && f.name.toLocaleLowerCase('vi').includes(query.toLocaleLowerCase('vi')),
  )
  function submit(event: FormEvent) {
    event.preventDefault()
    if (!food || !validAmount || !validDate(selectedDate)) {
      setError('Chọn món, lượng ăn và ngày hợp lệ.')
      return
    }
    onSave(food, Number(quantity), selectedDate, draftId)
  }
  return (
    <Modal
      title={entry ? 'Sửa món đã ăn' : 'Thêm vào nhật ký'}
      subtitle="Chọn món và nhập lượng đã ăn."
      onClose={onClose}
    >
      {!entry && !food && (
        <div className="tabs" role="group" aria-label="Cách thêm món">
          <button
            type="button"
            className={mode === 'library' ? 'active' : ''}
            onClick={() => setMode('library')}
          >
            Chọn từ thư viện
          </button>
          <button
            type="button"
            className={mode === 'describe' ? 'active' : ''}
            onClick={() => setMode('describe')}
          >
            Mô tả món ăn
          </button>
        </div>
      )}
      {!entry && !food && (
        <div hidden={mode !== 'describe'}>
          <NaturalFoodDraft
            foods={foods}
            date={date}
            onSave={onSaveBatch}
            analyze={analyze}
            active={mode === 'describe'}
          />
        </div>
      )}
      {mode === 'describe' && !entry && !food ? null : !food ? (
        <>
          <label className="search-box">
            <Search size={18} />
            <input
              aria-label="Tìm món để thêm nhật ký"
              autoFocus
              placeholder="Tìm trong thư viện của bạn…"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </label>
          <div className="picker-list">
            {filtered.map((f) => (
              <button
                className="picker-item"
                key={f.id}
                onClick={() => {
                  setFood(f)
                  setQuantity(String(f.basisQuantity))
                }}
              >
                <FoodIcon food={f} />
                <span>
                  <strong>{f.name}</strong>
                  <small>
                    {number(f.basisQuantity)} {unitLabel(f)} · {number(f.nutrition.kcal, 0)} kcal
                  </small>
                </span>
                <span className="picker-add">+</span>
              </button>
            ))}
          </div>
          {!filtered.length && (
            <Empty icon={<BookOpen />} title="Chưa tìm thấy món">
              Thêm món mới vào thư viện để sử dụng cho những lần sau.
            </Empty>
          )}
          <button className="button secondary full" onClick={onCreate}>
            Tạo món mới
          </button>
        </>
      ) : (
        <form className="entry-form" onSubmit={submit}>
          <div className="chosen-food">
            <FoodIcon food={food} photoFrom={foods.find((item) => item.id === food.id)} />
            <div>
              <strong>{food.name}</strong>
              <p>{food.description || `Số liệu trên ${food.basisQuantity} ${unitLabel(food)}`}</p>
            </div>
            {!entry && (
              <button type="button" className="text-button" onClick={() => setFood(undefined)}>
                Đổi món
              </button>
            )}
          </div>
          <div className="field-grid">
            <label className="field">
              <span>Lượng đã ăn ({unitLabel(food)})</span>
              <input
                autoFocus
                required
                type="number"
                min="0.01"
                max="100000"
                step="any"
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
              />
            </label>
            <label className="field">
              <span>Ngày ghi nhật ký</span>
              <input
                required
                type="date"
                value={selectedDate}
                onInput={(e) => setSelectedDate(e.currentTarget.value)}
                onChange={(e) => setSelectedDate(e.target.value)}
              />
            </label>
          </div>
          <div className="quantity-presets">
            {[0.5, 1, 1.5, 2].map((multiplier) => (
              <button
                type="button"
                key={multiplier}
                className={Number(quantity) === food.basisQuantity * multiplier ? 'active' : ''}
                onClick={() => setQuantity(String(food.basisQuantity * multiplier))}
              >
                {number(food.basisQuantity * multiplier)} {unitLabel(food)}
              </button>
            ))}
          </div>
          <div className="entry-preview">
            <span>Dinh dưỡng cho lượng đã chọn</span>
            <div>
              <strong>{number(nutrition.kcal, 0)}</strong>
              <small>kcal</small>
            </div>
            <MacroValues nutrition={nutrition} />
          </div>
          {entry && (
            <p className="field-help">
              Số liệu giữ theo lúc ghi món. Chỉnh thư viện sẽ không đổi dòng nhật ký này.
            </p>
          )}
          {selectedDate !== localDate() && (
            <p className="field-help">
              Món sẽ được ghi vào ngày {selectedDate.split('-').reverse().join('/')}, không phải hôm
              nay.
            </p>
          )}
          {error && (
            <p className="form-error" role="alert">
              {error}
            </p>
          )}
          <div className="form-actions">
            <button type="button" className="button secondary" onClick={onClose}>
              Hủy
            </button>
            <button className="button primary" type="submit" disabled={!validAmount}>
              <Check size={17} />
              {entry ? 'Lưu thay đổi' : 'Thêm món này'}
            </button>
          </div>
        </form>
      )}
    </Modal>
  )
}

import { newId } from '../domain/id.ts'
import { cleanFoodDescription } from '../domain/food-description.ts'
import { servingQuantity } from '../domain/servings.ts'
import { useState } from 'react'
import type { FormEvent } from 'react'
import { BookOpen, Check, Search } from 'lucide-react'
import type { DiaryEntry, Food, Nutrition } from '../domain/model.ts'
import { localDate, scaleNutrition, validDate } from '../domain/nutrition.ts'
import { Empty, FoodIcon, MacroValues, Modal } from './common.tsx'
import { number, unitLabel } from '../domain/format.ts'
import NaturalFoodDraft from './NaturalFoodDraft.tsx'
import DirectEntryForm from './DirectEntryForm.tsx'
import CatalogEstimate from './CatalogEstimate.tsx'
import type { CatalogFood } from '../domain/nutrition-catalog.ts'
import type { LibraryEntryInput } from '../domain/library-sentence.ts'
import type { AnalyzeFoodDraft } from '../../supabase/functions/_shared/food-draft.ts'

export default function EntryDialog({
  foods,
  date,
  initialFood,
  catalogFood,
  reviewCatalog,
  startDirect,
  entry,
  onSave,
  onSaveDirect,
  onSaveBatch,
  analyze,
  onCreate,
  onClose,
}: {
  foods: Food[]
  date: string
  initialFood?: Food
  catalogFood?: CatalogFood
  reviewCatalog?: () => void
  startDirect?: boolean
  entry?: DiaryEntry
  onSave: (food: Food, quantity: number, date: string, entryId?: string) => void
  onSaveDirect: (food: Food, quantity: number, date: string, entryId: string) => void
  onSaveBatch: (items: LibraryEntryInput[]) => Promise<boolean>
  analyze?: AnalyzeFoodDraft
  onCreate: () => void
  onClose: () => void
}) {
  const [draftId] = useState(() => entry?.id ?? newId())
  const [selectedFood, setFood] = useState<Food | undefined>(entry?.snapshot ?? initialFood)
  const food = catalogFood ?? selectedFood
  const catalogOrigin = catalogFood?.catalogOrigin ?? entry?.snapshot.catalogOrigin
  const [query, setQuery] = useState('')
  const [quantity, setQuantity] = useState(String(entry?.quantity ?? food?.basisQuantity ?? ''))
  const [quantityUnit, setQuantityUnit] = useState(food?.basisUnit)
  const [selectedDate, setSelectedDate] = useState(entry?.date ?? date)
  const [error, setError] = useState('')
  const [servingId, setServingId] = useState('')
  const [servingCount, setServingCount] = useState('1')
  const [mode, setMode] = useState<'library' | 'describe' | 'direct'>(
    startDirect ? 'direct' : 'library',
  )
  const quantityInput = catalogFood && quantityUnit !== catalogFood.basisUnit ? '' : quantity
  let consumedQuantity = Number(quantityInput)
  if (food && servingId) {
    try {
      consumedQuantity = servingQuantity(food, servingId, Number(servingCount))
    } catch {
      consumedQuantity = NaN
    }
  }
  const validAmount =
    !!food &&
    Number.isFinite(consumedQuantity) &&
    consumedQuantity > 0 &&
    consumedQuantity <= 1000000
  let nutrition: Nutrition | undefined
  try {
    if (food && validAmount) nutrition = scaleNutrition(food, consumedQuantity)
  } catch {
    // A very small basis or extreme quantity may exceed the calculation range.
  }
  const available = foods.filter((f) => !f.archived)
  const searchTerm = query.trim().toLocaleLowerCase('vi')
  const filtered = available.filter((f) => f.name.toLocaleLowerCase('vi').includes(searchTerm))
  function submit(event: FormEvent) {
    event.preventDefault()
    if (reviewCatalog) return
    if (!food || !nutrition || !validDate(selectedDate)) {
      setError('Chọn món, lượng ăn và ngày hợp lệ.')
      return
    }
    onSave(food, consumedQuantity, selectedDate, draftId)
  }
  return (
    <Modal
      title={
        entry ? 'Sửa món đã ăn' : catalogFood ? 'Ghi món tra cứu vào ngày' : 'Thêm vào nhật ký'
      }
      subtitle={food ? undefined : `Ngày ${date.split('-').reverse().join('/')}`}
      onClose={onClose}
    >
      {!entry && !food && (
        <div className="tabs entry-tabs" role="group" aria-label="Cách thêm món">
          <button
            type="button"
            className={mode === 'library' ? 'active' : ''}
            aria-pressed={mode === 'library'}
            onClick={() => setMode('library')}
          >
            Chọn từ thư viện
          </button>
          <button
            type="button"
            className={mode === 'direct' ? 'active' : ''}
            aria-pressed={mode === 'direct'}
            onClick={() => setMode('direct')}
          >
            Nhập trực tiếp
          </button>
          <button
            type="button"
            className={mode === 'describe' ? 'active' : ''}
            aria-pressed={mode === 'describe'}
            onClick={() => setMode('describe')}
          >
            Mô tả món ăn
          </button>
        </div>
      )}
      {!entry && !food && (
        <div hidden={mode !== 'direct'}>
          <DirectEntryForm
            id={draftId}
            date={date}
            onSave={(draftFood, amount, day) => onSaveDirect(draftFood, amount, day, draftId)}
            onClose={onClose}
          />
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
      {mode !== 'library' && !entry && !food ? null : !food ? (
        <>
          {available.length > 0 && (
            <label className="search-box">
              <Search size={18} />
              <input
                aria-label="Tìm món để thêm nhật ký"
                data-initial-focus
                placeholder="Tìm món"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </label>
          )}
          {filtered.length > 0 && (
            <div className="picker-list">
              {filtered.map((f) => (
                <button
                  className="picker-item"
                  key={f.id}
                  onClick={() => {
                    setFood(f)
                    setServingId('')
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
                  <span className="picker-add" aria-hidden="true">
                    +
                  </span>
                </button>
              ))}
            </div>
          )}
          {!filtered.length && (
            <Empty
              icon={<BookOpen />}
              title={searchTerm ? 'Không có món phù hợp' : 'Thư viện trống'}
              action={
                searchTerm && (
                  <button className="text-button" onClick={() => setQuery('')}>
                    Xóa tìm kiếm
                  </button>
                )
              }
            >
              {searchTerm ? 'Thử một tên khác.' : 'Tạo món trong thư viện để ghi vào nhật ký.'}
            </Empty>
          )}
          <button className="button secondary full" onClick={onCreate}>
            Tạo món trong thư viện
          </button>
        </>
      ) : (
        <form className="entry-form" onSubmit={submit}>
          <div className="chosen-food">
            <FoodIcon
              food={food}
              photoFrom={
                catalogFood || entry?.foodId === null
                  ? undefined
                  : foods.find((item) => item.id === (entry?.foodId ?? food.id))
              }
            />
            <div>
              <strong>{food.name}</strong>
              <p>
                {catalogFood
                  ? `${catalogFood.catalogOrigin.variant} · Số liệu trên ${number(food.basisQuantity)} ${unitLabel(food)}`
                  : cleanFoodDescription(food.description) ||
                    `Số liệu trên ${number(food.basisQuantity)} ${unitLabel(food)}`}
              </p>
            </div>
            {!entry && !catalogFood && (
              <button
                type="button"
                className="text-button"
                onClick={() => {
                  setFood(undefined)
                  setServingId('')
                  requestAnimationFrame(() =>
                    document
                      .querySelector<HTMLInputElement>('dialog[open] .search-box input')
                      ?.focus(),
                  )
                }}
              >
                Đổi món
              </button>
            )}
          </div>
          {catalogOrigin && <CatalogEstimate origin={catalogOrigin} />}
          {reviewCatalog && (
            <button type="button" className="button secondary" onClick={reviewCatalog}>
              Tải và xem lại số liệu
            </button>
          )}
          {!!food.servings?.length && (
            <label className="field">
              <span>Cách nhập lượng</span>
              <select
                value={servingId}
                onChange={(e) => {
                  setServingId(e.target.value)
                  setServingCount('1')
                }}
              >
                <option value="">Nhập trực tiếp ({unitLabel(food)})</option>
                {food.servings.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.label} — {number(item.quantity)} {unitLabel(food)}
                  </option>
                ))}
              </select>
            </label>
          )}
          {servingId && (
            <label className="field">
              <span>Số khẩu phần</span>
              <input
                required
                type="number"
                min="0.001"
                max="1000000"
                step="any"
                value={servingCount}
                onChange={(e) => setServingCount(e.target.value)}
              />
              {validAmount && (
                <small>
                  {number(consumedQuantity)} {unitLabel(food)}
                </small>
              )}
            </label>
          )}
          <div className="field-grid">
            {!servingId && (
              <label className="field">
                <span>Lượng đã ăn ({unitLabel(food)})</span>
                <input
                  autoFocus
                  data-initial-focus
                  required
                  type="number"
                  min={entry?.foodId === null || catalogFood ? '0' : '0.01'}
                  max="1000000"
                  step="any"
                  value={quantityInput}
                  onChange={(e) => {
                    setQuantityUnit(food.basisUnit)
                    setQuantity(e.target.value)
                  }}
                />
              </label>
            )}
            <label className="field">
              <span>Ngày ghi nhật ký</span>
              <input
                required
                type="date"
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
              />
            </label>
          </div>
          <div className="quantity-presets">
            {[0.5, 1, 1.5, 2].map((multiplier) => {
              const selected = servingId
                ? Number(servingCount) === multiplier
                : Number(quantityInput) === food.basisQuantity * multiplier
              return (
                <button
                  type="button"
                  key={multiplier}
                  className={selected ? 'active' : ''}
                  aria-pressed={selected}
                  onClick={() => {
                    if (servingId) setServingCount(String(multiplier))
                    else {
                      setQuantityUnit(food.basisUnit)
                      setQuantity(String(food.basisQuantity * multiplier))
                    }
                  }}
                >
                  {servingId
                    ? `${number(multiplier)} phần`
                    : `${number(food.basisQuantity * multiplier)} ${unitLabel(food)}`}
                </button>
              )
            })}
          </div>
          {nutrition ? (
            <div className="entry-preview">
              <span>Dinh dưỡng cho lượng đã chọn</span>
              <div>
                <strong>{number(nutrition.kcal, catalogFood ? 2 : 0)}</strong>
                <small>kcal</small>
              </div>
              <MacroValues nutrition={nutrition} digits={catalogFood ? 2 : 1} />
            </div>
          ) : (
            <p className="field-help">
              {validAmount
                ? 'Lượng vượt giới hạn tính toán.'
                : 'Nhập lượng đã ăn để tính dinh dưỡng.'}
            </p>
          )}
          {entry && <p className="field-help">Số liệu dinh dưỡng lấy theo bản chụp lúc ghi món.</p>}
          {selectedDate !== localDate() && (
            <p className="field-help">
              Ngày ghi món là {selectedDate.split('-').reverse().join('/')}.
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
            <button
              className="button primary"
              type="submit"
              disabled={!nutrition || !!reviewCatalog}
            >
              <Check size={17} />
              {entry ? 'Lưu thay đổi' : catalogFood ? 'Ghi vào ngày' : 'Ghi vào nhật ký'}
            </button>
          </div>
        </form>
      )}
    </Modal>
  )
}

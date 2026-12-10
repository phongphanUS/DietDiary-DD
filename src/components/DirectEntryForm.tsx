import { useId, useState } from 'react'
import { Check } from 'lucide-react'
import { directNutrients, parseDirectDraft } from '../domain/direct-entry.ts'
import type { DirectDraft } from '../domain/direct-entry.ts'
import { number } from '../domain/format.ts'
import type { Food, Unit } from '../domain/model.ts'
import { MacroValues } from './common.tsx'

export default function DirectEntryForm({
  id,
  date,
  onSave,
  onClose,
}: {
  id: string
  date: string
  onSave: (food: Food, quantity: number, date: string) => void
  onClose: () => void
}) {
  const [draft, setDraft] = useState<DirectDraft>({
    name: '',
    date,
    quantity: '',
    basisQuantity: '100',
    basisUnit: 'g',
    nutrition: { kcal: '', protein: '', carbs: '', fat: '' },
  })
  const [submitted, setSubmitted] = useState(false)
  const formId = useId()
  const parsed = parseDirectDraft(draft, id)
  const { food, quantity, preview } = parsed
  const fields = [
    ['basisQuantity', `Số liệu tính trên (${draft.basisUnit})`],
    ['quantity', `Lượng đã ăn (${draft.basisUnit})`],
  ] as const
  function change<K extends keyof DirectDraft>(key: K, value: DirectDraft[K]) {
    setDraft((current) => ({ ...current, [key]: value }))
  }
  function error(key: keyof typeof parsed.errors) {
    return submitted ? parsed.errors[key] : undefined
  }
  return (
    <form
      className="entry-form"
      noValidate
      onSubmit={(event) => {
        event.preventDefault()
        setSubmitted(true)
        if (food && quantity !== undefined) onSave(food, quantity, draft.date)
      }}
    >
      <label className="field">
        <span>Tên món</span>
        <input
          required
          maxLength={100}
          value={draft.name}
          aria-label="Tên món"
          aria-describedby={error('name') ? `${formId}-name` : undefined}
          aria-invalid={!!error('name')}
          onChange={(event) => change('name', event.target.value)}
        />
        {error('name') && (
          <small id={`${formId}-name`} className="form-error">
            {error('name')}
          </small>
        )}
      </label>
      <div className="field-grid">
        <label className="field">
          <span>Cơ sở dinh dưỡng</span>
          <select
            value={draft.basisUnit}
            onChange={(event) =>
              setDraft((current) => ({
                ...current,
                basisUnit: event.target.value as Unit,
                quantity: '',
                basisQuantity: '100',
              }))
            }
          >
            <option value="g">Theo gram (g)</option>
            <option value="ml">Theo mililít (ml)</option>
            <option value="serving">Cả phần đã ăn</option>
          </select>
        </label>
        <label className="field">
          <span>Ngày ghi nhật ký</span>
          <input
            required
            type="date"
            value={draft.date}
            aria-label="Ngày ghi nhật ký"
            aria-describedby={error('date') ? `${formId}-date` : undefined}
            aria-invalid={!!error('date')}
            onChange={(event) => change('date', event.target.value)}
          />
          {error('date') && (
            <small id={`${formId}-date`} className="form-error">
              {error('date')}
            </small>
          )}
        </label>
      </div>
      {draft.basisUnit !== 'serving' && (
        <div className="field-grid">
          {fields.map(([key, title]) => (
            <label className="field" key={key}>
              <span>{title}</span>
              <input
                required
                type="number"
                inputMode="decimal"
                step="any"
                value={draft[key]}
                aria-label={title}
                aria-describedby={error(key) ? `${formId}-${key}` : undefined}
                aria-invalid={!!error(key)}
                onChange={(event) => change(key, event.target.value)}
              />
              {error(key) && (
                <small id={`${formId}-${key}`} className="form-error">
                  {error(key)}
                </small>
              )}
            </label>
          ))}
        </div>
      )}
      <div className="field-grid">
        {directNutrients.map(([key, title]) => (
          <label className="field" key={key}>
            <span>{title}</span>
            <input
              required
              type="number"
              inputMode="decimal"
              step="any"
              min="0"
              value={draft.nutrition[key]}
              aria-label={title}
              aria-describedby={error(key) ? `${formId}-${key}` : undefined}
              aria-invalid={!!error(key)}
              onChange={(event) =>
                change('nutrition', { ...draft.nutrition, [key]: event.target.value })
              }
            />
            {error(key) && (
              <small id={`${formId}-${key}`} className="form-error">
                {error(key)}
              </small>
            )}
          </label>
        ))}
      </div>
      {preview ? (
        <div className="entry-preview">
          <span>Dinh dưỡng cho lượng đã chọn</span>
          <div>
            <strong>{number(preview.kcal)}</strong>
            <small>kcal</small>
          </div>
          <MacroValues nutrition={preview} />
        </div>
      ) : (
        <p
          className={submitted ? 'form-error' : 'field-help'}
          role={submitted ? 'alert' : undefined}
        >
          Điền đủ kcal, protein, carbs và fat để ghi món.
        </p>
      )}
      <div className="form-actions">
        <button type="button" className="button secondary" onClick={onClose}>
          Hủy
        </button>
        <button type="submit" className="button primary">
          <Check size={17} />
          Ghi vào nhật ký
        </button>
      </div>
    </form>
  )
}

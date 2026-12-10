import { newId } from '../domain/id.ts'
import { useState } from 'react'
import type { FormEvent } from 'react'
import { ArrowRight, Info } from 'lucide-react'
import type { Food, Nutrition, Unit } from '../domain/model.ts'
import { derivedKcal, validNutrition } from '../domain/nutrition.ts'
import { number } from '../domain/format.ts'
import PhotoPicker, { type PhotoChange } from './PhotoPicker.tsx'
import { LABEL_SOURCE } from '../../supabase/functions/_shared/nutrition-label.ts'
import { cleanFoodDescription } from '../domain/food-description.ts'
import { validServings } from '../domain/servings.ts'

export type FoodPrefill = {
  name: string
  basisQuantity: number | null
  basisUnit: Unit | null
  servingLabel: string
  nutrition: { [K in keyof Nutrition]: number | null }
  description: string
}

export default function FoodEditor({
  initial,
  onSave,
  onCancel,
  confirmEstimate = false,
  prefill,
}: {
  initial?: Food
  onSave: (food: Food, photo?: PhotoChange) => Promise<boolean> | void
  onCancel: () => void
  confirmEstimate?: boolean
  prefill?: FoodPrefill
}) {
  const labelMode = !!prefill || !!initial?.description.startsWith(LABEL_SOURCE)
  // Existing source kcal must remain explicit after removing the old OCR marker.
  const requireKcal = labelMode || !!initial
  const [draftId] = useState(() => initial?.id || newId())
  const [name, setName] = useState(prefill?.name ?? initial?.name ?? '')
  const [unit, setUnit] = useState<Unit | ''>(
    prefill ? (prefill.basisUnit ?? '') : (initial?.basisUnit ?? 'g'),
  )
  const [basis, setBasis] = useState(
    prefill
      ? prefill.basisQuantity === null
        ? ''
        : String(prefill.basisQuantity)
      : String(initial?.basisQuantity ?? 100),
  )
  const [serving, setServing] = useState(prefill?.servingLabel ?? initial?.servingLabel ?? 'phần')
  const [description, setDescription] = useState(
    cleanFoodDescription(prefill?.description ?? initial?.description ?? ''),
  )
  const inputValue = (key: keyof Nutrition) =>
    prefill
      ? prefill.nutrition[key] === null
        ? ''
        : String(prefill.nutrition[key])
      : initial
        ? String(initial.nutrition[key])
        : ''
  const [values, setValues] = useState({
    kcal: inputValue('kcal'),
    protein: inputValue('protein'),
    carbs: inputValue('carbs'),
    fat: inputValue('fat'),
  })
  const [error, setError] = useState('')
  const [portions, setPortions] = useState(() =>
    (initial?.servings ?? []).map((item) => ({ ...item, quantity: String(item.quantity) })),
  )
  const [photo, setPhoto] = useState<PhotoChange>()
  const [photoBusy, setPhotoBusy] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const ready = [values.protein, values.carbs, values.fat].every(
    (v) => v.trim() !== '' && Number.isFinite(Number(v)) && Number(v) >= 0 && Number(v) <= 100000,
  )
  const calculated = ready
    ? derivedKcal({
        protein: Number(values.protein),
        carbs: Number(values.carbs),
        fat: Number(values.fat),
      })
    : 0
  async function submit(event: FormEvent) {
    event.preventDefault()
    if (photoBusy || submitting) return
    const nutrition: Nutrition = {
      kcal: values.kcal.trim() ? Number(values.kcal) : calculated,
      protein: Number(values.protein),
      carbs: Number(values.carbs),
      fat: Number(values.fat),
    }
    const servings = portions.map((item) => ({
      ...item,
      label: item.label.trim(),
      quantity: Number(item.quantity),
    }))
    if (!validServings(servings)) {
      setError('Mỗi khẩu phần cần tên và lượng lớn hơn 0 (tối đa 100.000).')
      return
    }
    if (
      !name.trim() ||
      !unit ||
      (requireKcal && values.kcal.trim() === '') ||
      !ready ||
      !validNutrition(nutrition) ||
      !Number.isFinite(Number(basis)) ||
      Number(basis) <= 0 ||
      (unit === 'serving' && !serving.trim())
    ) {
      setError('Điền tên món, cơ sở tính và các số liệu hợp lệ trước khi lưu.')
      return
    }
    setSubmitting(true)
    setError('')
    try {
      await onSave(
        {
          id: draftId,
          name: name.trim(),
          basisQuantity: Number(basis),
          basisUnit: unit,
          servingLabel: unit === 'serving' ? serving.trim() : '',
          nutrition,
          description: cleanFoodDescription(description),
          servings,
          icon: initial?.icon ?? (unit === 'ml' ? 'milk' : 'leaf'),
          source: confirmEstimate ? 'estimate-demo' : 'manual',
          archived: initial?.archived ?? false,
          ...(initial?.catalogOrigin ? { catalogOrigin: initial.catalogOrigin } : {}),
          photoPath: initial?.photoPath,
          photoDataUrl: initial?.photoDataUrl,
        },
        photo,
      )
    } catch (error) {
      setError(error instanceof Error ? error.message : 'Chưa lưu được món.')
    } finally {
      setSubmitting(false)
    }
  }
  return (
    <form className="editor-form" onSubmit={submit}>
      <fieldset className="editor-fields" disabled={submitting}>
        <label className="field">
          <span>Tên món</span>
          <input
            required
            data-initial-focus
            maxLength={100}
            placeholder="Ví dụ: Ức gà áp chảo"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
        </label>
        <div className="form-section-title">
          <h3>Lượng cơ sở</h3>
        </div>
        <p className="field-help">Các số liệu bên dưới tương ứng với lượng này.</p>
        <div className="field-grid">
          <label className="field">
            <span>Lượng cơ sở</span>
            <input
              required
              type="number"
              min="0.01"
              max="100000"
              step="any"
              value={basis}
              onChange={(e) => setBasis(e.target.value)}
            />
          </label>
          <label className="field">
            <span>Đơn vị</span>
            <select
              required
              value={unit}
              onChange={(e) => {
                const next = e.target.value as Unit
                if (next !== unit && portions.length) {
                  setError('Xóa các khẩu phần trước khi đổi đơn vị cơ sở; không tự quy đổi g/ml.')
                  return
                }
                setUnit(next)
                if (!prefill) setBasis(next === 'serving' ? '1' : '100')
              }}
            >
              {prefill && <option value="">Chọn đơn vị trên nhãn</option>}
              <option value="g">Gram (g)</option>
              <option value="ml">Mililit (ml)</option>
              <option value="serving">Khẩu phần</option>
            </select>
          </label>
        </div>
        {unit === 'serving' && (
          <label className="field">
            <span>Tên khẩu phần</span>
            <input
              required
              maxLength={30}
              value={serving}
              onChange={(e) => setServing(e.target.value)}
              placeholder="cái, tô, phần…"
            />
          </label>
        )}
        <div className="form-section-title">
          <h3>Năng lượng và macro</h3>
        </div>
        <div className="field-grid nutrient-fields">
          {(['protein', 'carbs', 'fat', 'kcal'] as const).map((key) => (
            <label className={`field ${key}`} key={key}>
              <span>
                {
                  {
                    protein: 'Protein (g)',
                    carbs: 'Carbs (g)',
                    fat: 'Fat (g)',
                    kcal: requireKcal ? 'Calories (kcal)' : 'Calories (kcal, tùy chọn)',
                  }[key]
                }
              </span>
              <input
                required={key !== 'kcal' || requireKcal}
                type="number"
                min="0"
                max="100000"
                step="any"
                placeholder={
                  prefill ? 'Chưa đọc được' : key === 'kcal' && ready ? number(calculated, 0) : '0'
                }
                value={values[key]}
                onChange={(e) => setValues({ ...values, [key]: e.target.value })}
              />
            </label>
          ))}
        </div>
        <div className="inline-info">
          <Info size={16} />
          <p>
            {labelMode
              ? 'Giữ kcal trên nhãn; không tự thay bằng số tính từ macro.'
              : initial
                ? 'Giữ kcal đã lưu; nhập số cụ thể nếu muốn thay đổi.'
                : ready
                  ? `Kcal tính từ macro: ${number(calculated, 0)}.`
                  : 'Nếu để trống calories, app tính từ protein, carbs và fat.'}{' '}
            {ready &&
            values.kcal.trim() !== '' &&
            Math.round(Number(values.kcal) - calculated) !== 0
              ? 'Giữ kcal bạn nhập, không tự đổi macro.'
              : ''}
          </p>
        </div>
        <section className="servings-editor" aria-label="Khẩu phần cá nhân">
          <h3>Khẩu phần cá nhân</h3>
          <p className="field-help">
            Lưu lượng thường dùng, ví dụ Gói vừa · 68 g. Khi ghi món, app tính macro theo lượng bạn
            chọn.
          </p>
          {portions.map((portion, index) => (
            <div className="serving-row" key={portion.id}>
              <label className="field">
                <span>Tên khẩu phần</span>
                <input
                  required
                  maxLength={60}
                  placeholder="Gói vừa"
                  value={portion.label}
                  onChange={(e) =>
                    setPortions(
                      portions.map((item, i) =>
                        i === index ? { ...item, label: e.target.value } : item,
                      ),
                    )
                  }
                />
              </label>
              <label className="field">
                <span>
                  Lượng ({unit === 'serving' ? serving || 'phần cơ sở' : unit || 'chọn đơn vị'})
                </span>
                <input
                  required
                  type="number"
                  min="0.001"
                  max="100000"
                  step="any"
                  placeholder="68"
                  value={portion.quantity}
                  onChange={(e) =>
                    setPortions(
                      portions.map((item, i) =>
                        i === index ? { ...item, quantity: e.target.value } : item,
                      ),
                    )
                  }
                />
              </label>
              <button
                type="button"
                className="text-button"
                aria-label={`Xóa khẩu phần ${portion.label || index + 1}`}
                onClick={() => setPortions(portions.filter((_, i) => i !== index))}
              >
                Xóa
              </button>
              {ready &&
                (!requireKcal || values.kcal.trim()) &&
                Number(basis) > 0 &&
                Number(portion.quantity) > 0 && (
                  <small className="serving-preview">
                    {(['kcal', 'protein', 'carbs', 'fat'] as const)
                      .map(
                        (key) =>
                          `${number(((key === 'kcal' && !values.kcal.trim() ? calculated : Number(values[key])) * Number(portion.quantity)) / Number(basis), 1)} ${key === 'kcal' ? 'kcal' : { protein: 'g P', carbs: 'g C', fat: 'g F' }[key]}`,
                      )
                      .join(' · ')}
                  </small>
                )}
            </div>
          ))}
          <button
            type="button"
            className="button secondary"
            disabled={!unit || portions.length >= 50}
            onClick={() => setPortions([...portions, { id: newId(), label: '', quantity: '' }])}
          >
            Thêm khẩu phần
          </button>
        </section>
        <label className="field">
          <span>
            Ghi chú <small>tùy chọn</small>
          </span>
          <textarea
            rows={3}
            maxLength={600}
            placeholder="Ví dụ: Cân khi còn sống"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
        </label>
        <PhotoPicker food={initial} change={photo} onChange={setPhoto} onBusy={setPhotoBusy} />
        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
        <div className="form-actions">
          <button type="button" className="button secondary" onClick={onCancel}>
            Hủy
          </button>
          <button className="button primary" type="submit" disabled={photoBusy || submitting}>
            {submitting
              ? 'Đang lưu…'
              : confirmEstimate
                ? 'Lưu món mẫu'
                : initial
                  ? 'Lưu thay đổi'
                  : 'Lưu vào thư viện'}
            <ArrowRight size={17} />
          </button>
        </div>
      </fieldset>
    </form>
  )
}

import { newId } from '../domain/id.ts'
import { useState } from 'react'
import type { FormEvent } from 'react'
import { ArrowRight, Info } from 'lucide-react'
import type { Food, Nutrition, Unit } from '../domain/model.ts'
import { derivedKcal, validNutrition } from '../domain/nutrition.ts'
import { number } from '../domain/format.ts'
import PhotoPicker, { type PhotoChange } from './PhotoPicker.tsx'
import { LABEL_SOURCE } from '../../supabase/functions/_shared/nutrition-label.ts'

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
  const [description, setDescription] = useState(prefill?.description ?? initial?.description ?? '')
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
    if (
      !name.trim() ||
      !unit ||
      (labelMode && values.kcal.trim() === '') ||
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
          description: description.trim(),
          icon: initial?.icon ?? (unit === 'ml' ? 'milk' : 'leaf'),
          source: confirmEstimate ? 'estimate-demo' : 'manual',
          archived: initial?.archived ?? false,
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
        <PhotoPicker food={initial} change={photo} onChange={setPhoto} onBusy={setPhotoBusy} />
        <label className="field">
          <span>Tên món</span>
          <input
            required
            maxLength={100}
            placeholder="Ví dụ: Ức gà áp chảo"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
        </label>
        <div className="form-section-title">
          <span>01</span>
          <h3>Cơ sở dinh dưỡng</h3>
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
          <span>02</span>
          <h3>Calories & macro</h3>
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
                    kcal: labelMode ? 'Calories (kcal)' : 'Calories (kcal, tùy chọn)',
                  }[key]
                }
              </span>
              <input
                required={key !== 'kcal' || labelMode}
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
        <label className="field">
          <span>
            Mô tả / nguồn số liệu <small>tùy chọn</small>
          </span>
          <textarea
            rows={3}
            maxLength={600}
            placeholder="Sống hay chín? Nhãn sản phẩm hoặc cách chế biến…"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
        </label>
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
            {confirmEstimate ? 'Đã ổn, lưu món' : initial ? 'Lưu thay đổi' : 'Lưu vào thư viện'}
            <ArrowRight size={17} />
          </button>
        </div>
      </fieldset>
    </form>
  )
}

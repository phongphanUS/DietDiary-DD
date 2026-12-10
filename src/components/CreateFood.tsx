import { newId } from '../domain/id.ts'
import { useState } from 'react'
import { ArrowLeft, ArrowRight, Check } from 'lucide-react'
import type { Food } from '../domain/model.ts'
import { eggDemo } from '../domain/nutrition.ts'
import FoodEditor from './FoodEditor.tsx'
import { MacroValues } from './common.tsx'
import { number } from '../domain/format.ts'
import type { PhotoChange } from './PhotoPicker.tsx'
import LabelScanner from './LabelScanner.tsx'
import type { ScanLabel } from '../../supabase/functions/_shared/nutrition-label.ts'

export default function CreateFood({
  onSave,
  onBack,
  scanLabel,
}: {
  onSave: (food: Food, photo?: PhotoChange) => Promise<boolean> | void
  onBack: () => void
  scanLabel?: ScanLabel
}) {
  const [mode, setMode] = useState<'manual' | 'unknown' | 'label'>('manual')
  const [review, setReview] = useState(false)
  const [directEdit, setDirectEdit] = useState(false)
  const [estimateId] = useState(() => newId())
  const [counts, setCounts] = useState({ count: '3', weight: '50', oil: '10' })
  const count = Number(counts.count),
    weight = Number(counts.weight),
    oil = Number(counts.oil)
  const valid =
    Number.isFinite(count) &&
    count > 0 &&
    count <= 1000 &&
    Number.isFinite(weight) &&
    weight > 0 &&
    weight <= 1000 &&
    Number.isFinite(oil) &&
    oil >= 0 &&
    oil <= 1000 &&
    counts.oil !== ''
  const n = valid ? eggDemo(count, weight, oil) : undefined
  const sample: Food = {
    id: estimateId,
    name: 'Trứng chiên — ví dụ',
    basisQuantity: 1,
    basisUnit: 'serving',
    servingLabel: 'phần',
    nutrition: n ?? { kcal: 0, protein: 0, carbs: 0, fat: 0 },
    description: `${counts.count} trứng ${counts.weight} g cả vỏ, giả định phần ăn được 88%, ăn ${counts.oil} g dầu. Ví dụ tính từ nguyên liệu USDA; chưa có AI.`,
    icon: 'egg',
    source: 'estimate-demo',
    archived: false,
  }
  return (
    <div className="create-page">
      <button className="back-link" onClick={onBack}>
        <ArrowLeft size={17} />
        Quay lại thư viện
      </button>
      <div className="page-heading">
        <div>
          <h1>Tạo món trong thư viện</h1>
        </div>
      </div>
      <div className="create-layout">
        <section className="panel create-main">
          <div className="tabs create-tabs" role="group" aria-label="Cách nhập dinh dưỡng">
            <button
              className={mode === 'manual' ? 'active' : ''}
              aria-pressed={mode === 'manual'}
              onClick={() => setMode('manual')}
            >
              Nhập thủ công
            </button>
            <button
              className={mode === 'label' ? 'active' : ''}
              aria-pressed={mode === 'label'}
              onClick={() => setMode('label')}
            >
              Quét nhãn
            </button>
            <button
              className={mode === 'unknown' ? 'active' : ''}
              aria-pressed={mode === 'unknown'}
              onClick={() => setMode('unknown')}
            >
              Ví dụ ước tính
            </button>
          </div>
          <div hidden={mode !== 'manual'}>
            <FoodEditor onSave={onSave} onCancel={onBack} />
          </div>
          <div hidden={mode !== 'label'}>
            <LabelScanner scan={scanLabel} onSave={onSave} onCancel={onBack} />
          </div>
          {mode === 'unknown' &&
            (!review ? (
              <div className="estimate-form">
                <h2>Ước tính trứng chiên</h2>
                <p className="field-help">
                  Thử tính dinh dưỡng từ số trứng và lượng dầu bạn ăn. Để dùng AI, mở Nhật ký → Ghi
                  món → Mô tả món ăn.
                </p>
                <button className="button primary" onClick={() => setReview(true)}>
                  Mở ví dụ
                  <ArrowRight size={17} />
                </button>
              </div>
            ) : (
              <div className="estimate-review">
                <div className="review-heading">
                  <h2>Trứng chiên mẫu</h2>
                  <p>Đổi lượng nguyên liệu để tính lại dinh dưỡng.</p>
                </div>
                <div className="field-grid three">
                  {(
                    [
                      ['count', 'Số trứng'],
                      ['weight', 'Gram/quả, cả vỏ'],
                      ['oil', 'Dầu thực sự ăn (g)'],
                    ] as const
                  ).map(([key, label]) => (
                    <label className="field" key={key}>
                      <span>{label}</span>
                      <input
                        type="number"
                        min={key === 'oil' ? 0 : 0.01}
                        max="1000"
                        step="any"
                        value={counts[key]}
                        onChange={(e) => setCounts({ ...counts, [key]: e.target.value })}
                      />
                    </label>
                  ))}
                </div>
                <p className="field-help">
                  Phần ăn được ước tính bằng 88% khối lượng trứng cả vỏ. Nguồn số liệu USDA FDC
                  171287.
                </p>
                {n ? (
                  <>
                    <div className="estimate-result">
                      <strong>
                        {number(n.kcal, 0)}
                        <small>kcal / phần</small>
                      </strong>
                      <MacroValues nutrition={n} />
                    </div>
                    <details
                      className="direct-edit"
                      open={directEdit}
                      onToggle={(event) => setDirectEdit(event.currentTarget.open)}
                    >
                      <summary>Sửa trực tiếp macro và thông tin trước khi lưu</summary>
                      <FoodEditor
                        key={`${counts.count}:${counts.weight}:${counts.oil}`}
                        initial={sample}
                        confirmEstimate
                        onSave={onSave}
                        onCancel={() => setReview(false)}
                      />
                    </details>
                    {!directEdit && (
                      <div className="form-actions">
                        <button className="button secondary" onClick={() => setReview(false)}>
                          Quay lại
                        </button>
                        <button className="button primary" onClick={() => onSave(sample)}>
                          <Check size={17} />
                          Lưu món mẫu
                        </button>
                      </div>
                    )}
                  </>
                ) : (
                  <p className="form-error" role="alert">
                    Nhập lượng trứng dương và dầu không âm để tính.
                  </p>
                )}
              </div>
            ))}
        </section>
      </div>
    </div>
  )
}

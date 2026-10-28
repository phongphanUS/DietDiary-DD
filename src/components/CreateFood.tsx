import { newId } from '../domain/id.ts'
import { useState } from 'react'
import { ArrowLeft, ArrowRight, Check, Info, PencilLine, Sparkles, ScanLine } from 'lucide-react'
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
  const [draftName, setDraftName] = useState('')
  const [ingredients, setIngredients] = useState('')
  const [knowledge, setKnowledge] = useState('partial')
  const [preparation, setPreparation] = useState('')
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
          <h1>Thêm món ăn</h1>
        </div>
      </div>
      <div className="create-layout">
        <section className="panel create-main">
          <div className="mode-choice create-modes" role="group" aria-label="Cách nhập dinh dưỡng">
            <button
              className={mode === 'manual' ? 'selected' : ''}
              onClick={() => {
                setMode('manual')
                setReview(false)
              }}
            >
              <PencilLine size={20} />
              <strong>Tôi đã biết macro</strong>
              <small>Nhập từ nhãn hoặc số liệu của bạn</small>
            </button>
            <button
              className={mode === 'unknown' ? 'selected' : ''}
              onClick={() => {
                setMode('unknown')
                setReview(false)
              }}
            >
              <Sparkles size={20} />
              <strong>Tôi chưa biết macro</strong>
              <small>Bổ sung thông tin, xem và chỉnh lại</small>
            </button>
            <button
              className={mode === 'label' ? 'selected' : ''}
              aria-pressed={mode === 'label'}
              onClick={() => {
                setMode('label')
                setReview(false)
              }}
            >
              <ScanLine size={20} />
              <strong>Chụp nhãn</strong>
              <small>Đọc bảng dinh dưỡng bằng Luna</small>
            </button>
          </div>
          {mode === 'label' ? (
            <LabelScanner scan={scanLabel} onSave={onSave} onCancel={onBack} />
          ) : mode === 'manual' ? (
            <FoodEditor onSave={onSave} onCancel={onBack} />
          ) : !review ? (
            <div className="estimate-form">
              <div className="step-indicator">
                <span className="current">1. Thông tin món</span>
                <i />
                <span>2. Xem & chỉnh</span>
                <i />
                <span>3. Xác nhận</span>
              </div>
              <label className="field">
                <span>Tên món bạn muốn tìm hiểu</span>
                <input
                  maxLength={100}
                  placeholder="Ví dụ: Trứng chiên, bánh bao thịt…"
                  value={draftName}
                  onChange={(e) => setDraftName(e.target.value)}
                />
              </label>
              <label className="field">
                <span>Bạn biết thành phần đến mức nào?</span>
                <select value={knowledge} onChange={(e) => setKnowledge(e.target.value)}>
                  <option value="full">Biết nguyên liệu và lượng khá rõ</option>
                  <option value="partial">Biết một phần nguyên liệu</option>
                  <option value="name">Chỉ biết tên món / khẩu phần</option>
                </select>
              </label>
              {knowledge !== 'name' && (
                <label className="field">
                  <span>Nguyên liệu và lượng bạn biết</span>
                  <textarea
                    rows={3}
                    placeholder="3 trứng gà, mỗi quả 50 g cả vỏ… Không biết cũng được."
                    value={ingredients}
                    onChange={(e) => setIngredients(e.target.value)}
                  />
                </label>
              )}
              <label className="field">
                <span>Cách chế biến và lượng đã ăn</span>
                <textarea
                  rows={3}
                  placeholder="Chiên với khoảng một thìa dầu, ăn hết một phần…"
                  value={preparation}
                  onChange={(e) => setPreparation(e.target.value)}
                />
              </label>
              <div className="notice">
                <Info size={18} />
                <p>
                  <strong>AI chưa được kết nối trong bản mẫu.</strong> Thông tin trên sẽ dùng khi
                  tích hợp. Hiện bạn có thể thử luồng duyệt với ví dụ trứng chiên; ví dụ không phân
                  tích nội dung bạn vừa nhập.
                </p>
              </div>
              <button className="button primary full" onClick={() => setReview(true)}>
                Thử ví dụ trứng chiên
                <ArrowRight size={17} />
              </button>
            </div>
          ) : (
            <div className="estimate-review">
              <div className="step-indicator">
                <span>1. Thông tin món</span>
                <i />
                <span className="current">2. Xem & chỉnh</span>
                <i />
                <span>3. Xác nhận</span>
              </div>
              <div className="review-heading">
                <span className="tag amber">
                  <Sparkles size={13} />
                  Ví dụ ước tính
                </span>
                <h2>Trứng chiên</h2>
                <p>Điều chỉnh những gì bạn biết. Kết quả tính lại từ nguyên liệu.</p>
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
                Giả định phần ăn được là 88% khối lượng có vỏ. Nguồn nguyên liệu: USDA FDC 171287;
                không có tra cứu mới trong bản mẫu.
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
                        Đã ổn, lưu món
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
          )}
        </section>
        <aside className="create-aside">
          <div className="quiet-note">
            <span className="note-icon">
              <BookMark />
            </span>
            <h3>Thông tin món ăn</h3>
            <ul>
              <li>
                <Check size={15} />
                Ghi rõ lượng và đơn vị
              </li>
              <li>
                <Check size={15} />
                Phân biệt thực phẩm sống / chín
              </li>
              <li>
                <Check size={15} />
                Ước tính chỉ lưu khi bạn đồng ý
              </li>
            </ul>
          </div>
        </aside>
      </div>
    </div>
  )
}

function BookMark() {
  return <PencilLine size={25} strokeWidth={1.4} />
}

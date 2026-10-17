import { newId } from '../domain/id.ts'
import { useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { Calculator, Check, Info, SlidersHorizontal } from 'lucide-react'
import type { DailyTarget } from '../domain/model.ts'
import { derivedKcal, localDate, validDate, validNutrition } from '../domain/nutrition.ts'
import { number } from '../domain/format.ts'
import { ACTIVITY_LEVELS, calculateTdee, type TdeeInput } from '../domain/tdee.ts'
import { calculateMacros, MACRO_PRESETS } from '../domain/macros.ts'

export default function Targets({
  target,
  onSave,
}: {
  target?: DailyTarget
  onSave: (target: DailyTarget) => void
}) {
  const draftIds = useRef(new Map<string, string>())
  const [mode, setMode] = useState<'manual' | 'guided'>('manual')
  const [values, setValues] = useState({
    protein: String(target?.nutrition.protein ?? ''),
    carbs: String(target?.nutrition.carbs ?? ''),
    fat: String(target?.nutrition.fat ?? ''),
    kcal: target?.kcalMode === 'explicit' ? String(target.nutrition.kcal) : '',
  })
  const [date, setDate] = useState(localDate())
  const [explicit, setExplicit] = useState(target?.kcalMode === 'explicit')
  const [error, setError] = useState('')
  const calorieInput = useRef<HTMLInputElement>(null)
  const [body, setBody] = useState({
    age: '',
    height: '',
    weight: '',
    sex: '',
    activity: '',
    goal: 'maintain',
    adjustment: '',
  })
  const [tdee, setTdee] = useState<ReturnType<typeof calculateTdee> | null>(null)
  const [tdeeError, setTdeeError] = useState('')
  const [macroResult, setMacroResult] = useState<ReturnType<typeof calculateMacros> | null>(null)
  const [macroError, setMacroError] = useState('')
  function calculate(event: FormEvent) {
    event.preventDefault()
    setTdee(null)
    setTdeeError('')
    setMacroResult(null)
    setMacroError('')
    try {
      if (
        [body.age, body.height, body.weight, body.sex, body.activity].some(
          (value) => value.trim() === '',
        )
      )
        throw new Error('Điền đủ tuổi, chiều cao, cân nặng, giới tính và mức vận động.')
      if (body.goal !== 'maintain' && body.adjustment.trim() === '')
        throw new Error('Nhập mức calories muốn cộng hoặc trừ mỗi ngày.')
      const result = calculateTdee({
        age: Number(body.age),
        heightCm: Number(body.height),
        weightKg: Number(body.weight),
        sex: body.sex as TdeeInput['sex'],
        activity: body.activity,
        goal: body.goal as TdeeInput['goal'],
        adjustmentKcal: body.goal === 'maintain' ? 0 : Number(body.adjustment),
      })
      setTdee(result)
      try {
        setMacroResult(
          calculateMacros({
            goal: body.goal as TdeeInput['goal'],
            weightKg: Number(body.weight),
            targetKcal: result.targetKcal,
          }),
        )
      } catch (error) {
        setMacroError(error instanceof Error ? error.message : 'Không tính được macro.')
      }
    } catch (error) {
      setTdeeError(error instanceof Error ? error.message : 'Không tính được TDEE.')
    }
  }
  const ready = [values.protein, values.carbs, values.fat].every(
    (v) => v.trim() !== '' && Number.isFinite(Number(v)) && Number(v) >= 0 && Number(v) <= 10000,
  )
  const calculated = ready
    ? derivedKcal({
        protein: Number(values.protein),
        carbs: Number(values.carbs),
        fat: Number(values.fat),
      })
    : 0
  const calories = explicit ? Number(values.kcal) : calculated
  function submit(event: FormEvent) {
    event.preventDefault()
    const nutrition = {
      kcal: calories,
      protein: Number(values.protein),
      carbs: Number(values.carbs),
      fat: Number(values.fat),
    }
    if (
      !ready ||
      !validNutrition(nutrition) ||
      nutrition.kcal <= 0 ||
      !validDate(date) ||
      (explicit && values.kcal.trim() === '')
    ) {
      setError('Nhập mục tiêu hợp lệ, calories lớn hơn 0 và ngày áp dụng.')
      return
    }
    const id = draftIds.current.get(date) ?? newId()
    draftIds.current.set(date, id)
    onSave({
      id,
      effectiveFrom: date,
      nutrition,
      kcalMode: explicit ? 'explicit' : 'derived',
    })
    setError('')
  }
  return (
    <>
      <div className="page-heading">
        <div>
          <h1>Mục tiêu dinh dưỡng</h1>
        </div>
      </div>
      <div className="target-layout focused-layout">
        <section className="panel target-form">
          <div className="tabs" role="group" aria-label="Cách thiết lập mục tiêu">
            <button className={mode === 'manual' ? 'active' : ''} onClick={() => setMode('manual')}>
              <SlidersHorizontal size={16} />
              Nhập mục tiêu
            </button>
            <button className={mode === 'guided' ? 'active' : ''} onClick={() => setMode('guided')}>
              <Calculator size={16} />
              Tính TDEE
            </button>
          </div>
          {mode === 'manual' ? (
            <form className="editor-form" onSubmit={submit}>
              <h2>Macro hằng ngày</h2>
              <p className="field-help">Calories từ macro: 4 × protein + 4 × carbs + 9 × fat.</p>
              <div className="field-grid three nutrient-fields">
                {(['protein', 'carbs', 'fat'] as const).map((key) => (
                  <label className={`field ${key}`} key={key}>
                    <span>
                      {{ protein: 'Protein (g)', carbs: 'Carbs (g)', fat: 'Fat (g)' }[key]}
                    </span>
                    <input
                      required
                      type="number"
                      min="0"
                      max="10000"
                      step="any"
                      placeholder="0"
                      value={values[key]}
                      onChange={(e) => setValues({ ...values, [key]: e.target.value })}
                    />
                  </label>
                ))}
              </div>
              <label className="checkbox-field">
                <input
                  type="checkbox"
                  checked={explicit}
                  onChange={(e) => setExplicit(e.target.checked)}
                />
                <span>Tôi muốn nhập calories riêng</span>
              </label>
              {explicit && (
                <label className="field">
                  <span>Calories mục tiêu (kcal)</span>
                  <input
                    ref={calorieInput}
                    required
                    type="number"
                    min="1"
                    max="100000"
                    step="any"
                    placeholder={String(calculated)}
                    value={values.kcal}
                    onChange={(e) => setValues({ ...values, kcal: e.target.value })}
                  />
                </label>
              )}
              <div className="calculated-target">
                <div>
                  <span>{explicit ? 'Calories bạn chọn' : 'Calories tính từ macro'}</span>
                  <strong>
                    {(explicit ? values.kcal.trim() !== '' && Number.isFinite(calories) : ready)
                      ? number(calories, 0)
                      : '—'}
                    <small>kcal / ngày</small>
                  </strong>
                </div>
                <span className="formula">{explicit ? 'Kcal nhập riêng' : '4P + 4C + 9F'}</span>
              </div>
              {explicit &&
                ready &&
                values.kcal.trim() !== '' &&
                Math.round(calories - calculated) !== 0 && (
                  <div className="notice amber-notice">
                    <Info size={18} />
                    <p>
                      Kcal từ macro là {number(calculated, 0)}. Chênh lệch{' '}
                      {number(calories - calculated, 0)} kcal; app giữ mục tiêu bạn nhập và không tự
                      đổi macro.
                    </p>
                  </div>
                )}
              <label className="field">
                <span>Áp dụng từ ngày</span>
                <input
                  required
                  type="date"
                  value={date}
                  onInput={(e) => setDate(e.currentTarget.value)}
                  onChange={(e) => setDate(e.target.value)}
                />
              </label>
              <p className="field-help">
                Ngày trước giữ mục tiêu cũ, trừ khi bạn chọn ngày áp dụng lùi lại.
              </p>
              {error && (
                <p className="form-error" role="alert">
                  {error}
                </p>
              )}
              <div className="form-actions">
                <button type="submit" className="button primary">
                  <Check size={17} />
                  Lưu mục tiêu
                </button>
              </div>
            </form>
          ) : (
            <form
              className="guided-target editor-form"
              onSubmit={calculate}
              onChange={() => {
                setTdee(null)
                setTdeeError('')
                setMacroResult(null)
                setMacroError('')
              }}
            >
              <h2>Tính calories tiêu hao mỗi ngày</h2>
              <p className="field-help">
                Mifflin–St Jeor × hệ số vận động. Ước tính cho người từ 18 tuổi.
              </p>
              <label className="field">
                <span>Mục tiêu</span>
                <select
                  value={body.goal}
                  onChange={(e) => setBody({ ...body, goal: e.target.value })}
                >
                  <option value="maintain">Giữ cân</option>
                  <option value="lose">Giảm cân</option>
                  <option value="gain">Tăng cân</option>
                </select>
              </label>
              <div className="field-grid three">
                <label className="field">
                  <span>Tuổi</span>
                  <input
                    required
                    type="number"
                    min="18"
                    max="120"
                    step="1"
                    placeholder="25"
                    value={body.age}
                    onChange={(e) => setBody({ ...body, age: e.target.value })}
                  />
                </label>
                <label className="field">
                  <span>Chiều cao (cm)</span>
                  <input
                    required
                    type="number"
                    min="50"
                    max="300"
                    step="any"
                    placeholder="170"
                    value={body.height}
                    onChange={(e) => setBody({ ...body, height: e.target.value })}
                  />
                </label>
                <label className="field">
                  <span>Cân nặng (kg)</span>
                  <input
                    required
                    type="number"
                    min="10"
                    max="500"
                    step="any"
                    placeholder="65"
                    value={body.weight}
                    onChange={(e) => setBody({ ...body, weight: e.target.value })}
                  />
                </label>
              </div>
              <label className="field">
                <span>Giới tính dùng trong công thức</span>
                <select
                  required
                  value={body.sex}
                  onChange={(e) => setBody({ ...body, sex: e.target.value })}
                >
                  <option value="">Chọn giới tính</option>
                  <option value="male">Nam</option>
                  <option value="female">Nữ</option>
                </select>
              </label>
              <label className="field">
                <span>Mức vận động</span>
                <select
                  required
                  value={body.activity}
                  onChange={(e) => setBody({ ...body, activity: e.target.value })}
                >
                  <option value="">Chọn mức vận động</option>
                  {ACTIVITY_LEVELS.map((level) => (
                    <option key={level.id} value={level.id}>
                      {level.label} (×{level.factor})
                    </option>
                  ))}
                </select>
              </label>
              {body.goal !== 'maintain' && (
                <label className="field">
                  <span>
                    {body.goal === 'lose'
                      ? 'Calories muốn giảm so với TDEE (kcal/ngày)'
                      : 'Calories muốn tăng so với TDEE (kcal/ngày)'}
                  </span>
                  <input
                    required
                    type="number"
                    min="0"
                    max="100000"
                    step="any"
                    value={body.adjustment}
                    onChange={(e) => setBody({ ...body, adjustment: e.target.value })}
                  />
                </label>
              )}
              {tdeeError && (
                <p className="form-error" role="alert">
                  {tdeeError}
                </p>
              )}
              <button type="submit" className="button primary">
                <Calculator size={17} aria-hidden="true" />
                Tính TDEE
              </button>
              {tdee && (
                <section className="tdee-result" aria-label="Kết quả TDEE" role="status">
                  <dl>
                    <div>
                      <dt>Năng lượng nghỉ (BMR/REE)</dt>
                      <dd>{number(tdee.restingKcal, 0)} kcal/ngày</dd>
                    </div>
                    <div>
                      <dt>TDEE — calories giữ cân</dt>
                      <dd>{number(tdee.tdeeKcal, 0)} kcal/ngày</dd>
                    </div>
                    {body.goal !== 'maintain' && (
                      <div>
                        <dt>Calories sau điều chỉnh ({number(tdee.delta, 0)} kcal)</dt>
                        <dd>{number(tdee.targetKcal, 0)} kcal/ngày</dd>
                      </div>
                    )}
                  </dl>
                  {macroResult && (
                    <dl aria-label="Macro theo calories mục tiêu">
                      <div>
                        <dt>Protein</dt>
                        <dd>{number(macroResult.protein, 1)} g/ngày</dd>
                      </div>
                      <div>
                        <dt>Fat</dt>
                        <dd>{number(macroResult.fat, 1)} g/ngày</dd>
                      </div>
                      <div>
                        <dt>Carbs</dt>
                        <dd>{number(macroResult.carbs, 1)} g/ngày</dd>
                      </div>
                    </dl>
                  )}
                  {macroError && (
                    <p className="form-error" role="alert">
                      {macroError}
                    </p>
                  )}
                  <p className="field-help">
                    {macroResult
                      ? 'Chuyển calories và macro sang form để chỉnh và xác nhận lưu.'
                      : 'Có thể dùng calories này rồi nhập macro thủ công.'}
                  </p>
                  <button
                    type="button"
                    className="button secondary full"
                    onClick={() => {
                      setValues((v) =>
                        macroResult
                          ? {
                              kcal: String(macroResult.kcal),
                              protein: String(macroResult.protein),
                              carbs: String(macroResult.carbs),
                              fat: String(macroResult.fat),
                            }
                          : { ...v, kcal: String(tdee.targetKcal) },
                      )
                      setExplicit(true)
                      setMode('manual')
                      setError('')
                      window.requestAnimationFrame(() => calorieInput.current?.focus())
                    }}
                  >
                    {macroResult ? 'Dùng calories và macro này' : 'Dùng calories này'}
                  </button>
                </section>
              )}
              <details className="tdee-formula">
                <summary>Công thức và nguồn</summary>
                <p>Nam: 10 × kg + 6,25 × cm − 5 × tuổi + 5.</p>
                <p>Nữ: 10 × kg + 6,25 × cm − 5 × tuổi − 161.</p>
                <p>
                  TDEE = năng lượng nghỉ × hệ số vận động. Giữ cân dùng TDEE; tăng/giảm cân cộng/trừ
                  mức kcal bạn nhập.
                </p>
                <p>
                  Protein = {MACRO_PRESETS[body.goal as TdeeInput['goal']].proteinPerKg} × kg; fat ={' '}
                  {MACRO_PRESETS[body.goal as TdeeInput['goal']].fatPerKg} × kg. Carbs = (calories
                  mục tiêu − 4 × protein − 9 × fat) / 4. Đây là preset của DietDiary, có thể chỉnh
                  trước khi lưu.
                </p>
                <p>
                  <a
                    href="https://pubmed.ncbi.nlm.nih.gov/2305711/"
                    target="_blank"
                    rel="noreferrer"
                  >
                    Nghiên cứu Mifflin–St Jeor
                  </a>{' '}
                  ·{' '}
                  <a
                    href="https://www.pearson.com/channels/calculators/calorie-deficit-calculator"
                    target="_blank"
                    rel="noreferrer"
                  >
                    Hệ số vận động tham khảo
                  </a>
                </p>
              </details>
              <button type="button" className="text-button" onClick={() => setMode('manual')}>
                Nhập mục tiêu thủ công
              </button>
            </form>
          )}
        </section>
      </div>
    </>
  )
}

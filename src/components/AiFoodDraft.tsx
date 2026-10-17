import { useEffect, useRef, useState } from 'react'
import { Check, Trash2 } from 'lucide-react'
import {
  draftItemNutrition,
  draftTotals,
  parseFoodDraft,
  type AnalyzeFoodDraft,
  type FoodDraft,
  type DraftRequest,
} from '../../supabase/functions/_shared/food-draft.ts'
import type { Food } from '../domain/model.ts'
import type { LibraryEntryInput } from '../domain/library-sentence.ts'
import {
  readyLibraryItem,
  libraryEntriesFromDraft,
  editDraftItem,
} from '../domain/natural-draft.ts'
import { newId } from '../domain/id.ts'
import { localDate } from '../domain/nutrition.ts'
import { number } from '../domain/format.ts'
import { FoodIcon, MacroValues } from './common.tsx'
import { FoodDraftApiError, retryWaitLabel } from '../data/supabase/food-draft.ts'
import { createAiDebugEntry, startAiDebugTrace, type AiDebugEntry } from '../domain/ai-debug.ts'
import { localAiDebugEnabled, saveAiDebugFile } from '../data/ai-debug-file.ts'
import VoiceInput from './VoiceInput.tsx'
import { appendSpeech } from '../domain/speech-input.ts'

export default function AiFoodDraft({
  foods,
  date,
  analyze,
  onSave,
  active = true,
}: {
  foods: Food[]
  date: string
  analyze: AnalyzeFoodDraft
  onSave: (items: LibraryEntryInput[]) => Promise<boolean>
  active?: boolean
}) {
  const [text, setText] = useState('')
  const [draft, setDraft] = useState<FoodDraft | null>(null)
  const [busy, setBusy] = useState(false)
  const [saving, setSaving] = useState(false)
  const [voiceActive, setVoiceActive] = useState(false)
  const [error, setError] = useState('')
  const [retrySeconds, setRetrySeconds] = useState(0)
  const [logError, setLogError] = useState('')
  const [excluded, setExcluded] = useState<Set<string>>(new Set())
  const pending = useRef<{ signature: string; id: string } | null>(null)
  const controller = useRef<AbortController | null>(null)
  const running = useRef(false)
  const alive = useRef(true)
  const editingStart = useRef<FoodDraft | null>(null)
  const resultRef = useRef<HTMLParagraphElement | null>(null)
  const selectRefs = useRef(new Map<string, HTMLSelectElement>())
  const focusTarget = useRef<string | null>(null)
  const [completedRequest, setCompletedRequest] = useState(0)
  useEffect(() => {
    if (!completedRequest) return
    const target = focusTarget.current
    if (target) selectRefs.current.get(target)?.focus()
    else resultRef.current?.focus()
  }, [completedRequest])
  useEffect(() => {
    alive.current = true
    return () => {
      alive.current = false
      controller.current?.abort()
    }
  }, [])
  useEffect(() => {
    if (retrySeconds <= 0) return
    const timer = setTimeout(() => setRetrySeconds((seconds) => Math.max(0, seconds - 1)), 1000)
    return () => clearTimeout(timer)
  }, [retrySeconds])
  function record(entry: AiDebugEntry) {
    if (!localAiDebugEnabled) return
    void saveAiDebugFile(entry).catch(() => {
      if (alive.current)
        setLogError('Không ghi được file log AI. Kiểm tra Vite trên laptop; bản nháp vẫn được giữ.')
    })
  }
  function logChange(next: FoodDraft, label: string, previous: FoodDraft | null = draft) {
    record(
      createAiDebugEntry(
        {
          requestId: newId(),
          text: label,
          date: next.date,
          today: localDate(),
          previous,
          action: 'resolve',
          debug: true,
        },
        {
          ...next,
          debug: {
            version: 1,
            model: 'none',
            promptVersion: 'draft-ui-v1/2026-10-15',
            responseText: null,
            aiDraft: null,
          },
        },
        null,
        0,
      ),
    )
  }
  async function requestDraft(selections?: { itemId: string; foodId: string }[]) {
    const resolving = selections !== undefined
    if (
      running.current ||
      voiceActive ||
      (!resolving && (!text.trim() || retrySeconds > 0)) ||
      (resolving && !draft)
    )
      return
    running.current = true
    setBusy(true)
    setError('')
    setLogError('')
    const input: Omit<DraftRequest, 'requestId'> = {
      text: resolving ? 'Chọn món từ thư viện' : text.trim(),
      date: draft?.date ?? date,
      today: localDate(),
      previous: draft,
      action: resolving ? 'resolve' : 'analyze',
      selections,
      debug: localAiDebugEnabled,
    }
    const signature = JSON.stringify(input)
    if (pending.current?.signature !== signature) pending.current = { signature, id: newId() }
    const request = { ...input, requestId: pending.current!.id }
    const nextController = new AbortController()
    controller.current = nextController
    let timedOut = false
    const timeout = setTimeout(() => {
      timedOut = true
      nextController.abort()
    }, 120000)
    const trace = startAiDebugTrace(request)
    try {
      const next = await analyze(request, nextController.signal)
      if (nextController.signal.aborted || !alive.current) return
      record(trace(next, null))
      setDraft(parseFoodDraft(next))
      focusTarget.current = resolving ? (selections?.[0]?.itemId ?? null) : null
      setCompletedRequest((value) => value + 1)
      if (!resolving) setText('')
      pending.current = null
    } catch (err) {
      record(
        trace(null, {
          code:
            err instanceof FoodDraftApiError
              ? err.code
              : timedOut
                ? 'AI_CLIENT_TIMEOUT'
                : nextController.signal.aborted
                  ? 'AI_REQUEST_CANCELLED'
                  : 'AI_CLIENT_ERROR',
          message: err instanceof Error ? err.message : 'Chưa phân tích được.',
          debug: err instanceof FoodDraftApiError ? err.debug : undefined,
        }),
      )
      if (alive.current) {
        if (err instanceof FoodDraftApiError) setRetrySeconds(err.retryAfterSeconds)
        setError(
          timedOut
            ? 'Đã hết thời gian chờ AI. Câu nhập và bản nháp vẫn được giữ.'
            : err instanceof Error
              ? err.message
              : 'Chưa phân tích được.',
        )
      }
    } finally {
      clearTimeout(timeout)
      running.current = false
      if (alive.current) setBusy(false)
    }
  }
  function edit(id: string, patch: Parameters<typeof editDraftItem>[2]) {
    if (!draft) return
    try {
      setDraft(editDraftItem(draft, id, patch))
      setError('')
    } catch (error) {
      setError(error instanceof Error ? error.message : 'Lượng không hợp lệ.')
    }
  }
  const chosen =
    draft?.items.filter((item) => readyLibraryItem(item) && !excluded.has(item.id)) ?? []
  const totals = draft ? draftTotals(draft) : null
  const chosenTotals = draft ? draftTotals({ ...draft, items: chosen }) : null
  async function save() {
    if (!draft || running.current || voiceActive || text.trim()) return
    running.current = true
    setSaving(true)
    setError('')
    const trace = startAiDebugTrace({
      requestId: newId(),
      text: 'Xác nhận ghi các món thư viện đã chọn',
      date: draft.date,
      today: localDate(),
      previous: draft,
      action: 'resolve',
      selections: chosen.map((item) => ({ itemId: item.id, foodId: item.foodId! })),
      debug: localAiDebugEnabled,
    })
    try {
      const entries = libraryEntriesFromDraft(draft, excluded)
      const success = await onSave(entries)
      if (success)
        logChange(
          { ...draft, items: chosen },
          'Đã xác nhận ghi ' + entries.length + ' món thư viện',
        )
      else {
        const message = 'Chưa xác nhận lưu. Giữ bản nháp để thử lại; ID từng dòng không đổi.'
        record(trace(null, { code: 'DIARY_SAVE_UNCONFIRMED', message }))
        if (alive.current) setError(message)
      }
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Chưa lưu được; bản nháp vẫn được giữ.'
      record(trace(null, { code: 'DIARY_SAVE_ERROR', message: message.slice(0, 500) }))
      if (alive.current) setError(message)
    } finally {
      running.current = false
      if (alive.current) setSaving(false)
    }
  }
  const locked = busy || saving || voiceActive
  return (
    <section className="natural-draft" aria-label="Nhập món bằng câu" aria-busy={busy || saving}>
      <p className="field-help">
        Mô tả được gửi tới Gemini để tạo bản nháp. Bạn xác nhận trước khi ghi nhật ký.
      </p>
      <label className="field">
        <span>{draft ? 'Bổ sung hoặc sửa bản nháp' : 'Bạn đã ăn gì?'}</span>
        <textarea
          rows={3}
          maxLength={2000}
          disabled={locked}
          value={text}
          onChange={(event) => setText(event.target.value)}
          placeholder={
            draft
              ? 'Gà còn 100g, bỏ dòng Oishi'
              : 'Một gói Oishi bí đỏ 68g và 150g đùi tỏi gà phi lê không da'
          }
        />
      </label>
      <VoiceInput
        disabled={busy || saving}
        active={active}
        onActiveChange={setVoiceActive}
        onTranscript={(spoken) => setText(appendSpeech(text, spoken))}
      />
      <div className="photo-actions">
        <button
          type="button"
          className="button primary"
          disabled={locked || retrySeconds > 0 || !text.trim()}
          onClick={() => void requestDraft()}
        >
          {busy
            ? 'Đang xử lý…'
            : retrySeconds > 0
              ? 'Thử lại sau ' + retryWaitLabel(retrySeconds)
              : draft
                ? 'Cập nhật bản nháp'
                : 'Phân tích'}
        </button>
        {draft && (
          <button
            type="button"
            className="button secondary"
            disabled={locked}
            onClick={() => {
              logChange({ ...draft, items: [] }, 'Bắt đầu lại bản nháp')
              setDraft(null)
              setExcluded(new Set())
              setError('')
              pending.current = null
            }}
          >
            Bắt đầu lại
          </button>
        )}
      </div>
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
      <div aria-live="polite">
        {draft && (
          <p className="field-help" ref={resultRef} tabIndex={-1}>
            Bản nháp: {draft.items.length} dòng.
          </p>
        )}
        {draft?.questions.map((question, index) => (
          <p key={index}>{question}</p>
        ))}
        {draft?.message && !/đã (?:ghi|lưu)|da (?:ghi|luu)/i.test(draft.message) && (
          <p className="field-help">{draft.message}</p>
        )}
      </div>
      {draft?.items.map((item) => {
        const nutrition = draftItemNutrition(item)
        const food = foods.find((food) => food.id === item.foodId)
        const eligible = readyLibraryItem(item)
        return (
          <article className="natural-draft-row" key={item.id}>
            <div className="natural-row-heading">
              <label className="checkbox-field">
                <input
                  type="checkbox"
                  disabled={locked || !eligible}
                  checked={eligible && !excluded.has(item.id)}
                  onChange={(event) => {
                    const next = new Set(excluded)
                    if (event.target.checked) next.delete(item.id)
                    else next.add(item.id)
                    setExcluded(next)
                    logChange(
                      draft,
                      (event.target.checked ? 'Chọn dòng: ' : 'Bỏ chọn dòng: ') + item.id,
                    )
                  }}
                />
                <span>{item.name}</span>
              </label>
              {food && <FoodIcon food={food} />}
              <button
                type="button"
                className="icon-button"
                disabled={locked}
                aria-label={'Bỏ ' + item.name + ' khỏi bản nháp'}
                onClick={() => {
                  const next = { ...draft, items: draft.items.filter((row) => row.id !== item.id) }
                  logChange(next, 'Bỏ dòng: ' + item.id)
                  setDraft(next)
                }}
              >
                <Trash2 size={17} />
              </button>
            </div>
            {item.resolution && (
              <p className={item.resolution.status === 'matched' ? 'field-help' : 'form-error'}>
                {item.resolution.reason}
              </p>
            )}
            {item.resolution?.status !== 'matched' &&
              item.resolution?.candidates.map((candidate) => {
                const candidateFood = foods.find((food) => food.id === candidate.foodId)
                return (
                  <button
                    key={candidate.foodId}
                    type="button"
                    className="button secondary food-candidate"
                    disabled={locked}
                    onClick={() =>
                      void requestDraft([{ itemId: item.id, foodId: candidate.foodId }])
                    }
                  >
                    {candidateFood && <FoodIcon food={candidateFood} />}
                    <span>
                      {candidate.name}
                      <small>{candidate.reason}</small>
                    </span>
                  </button>
                )
              })}
            <label className="field">
              <span>{item.foodId ? 'Món đã chọn' : 'Chọn món khác trong thư viện'}</span>
              <select
                ref={(node) => {
                  if (node) selectRefs.current.set(item.id, node)
                  else selectRefs.current.delete(item.id)
                }}
                disabled={locked}
                value={item.foodId ?? ''}
                onChange={(event) => {
                  if (event.target.value)
                    void requestDraft([{ itemId: item.id, foodId: event.target.value }])
                }}
              >
                <option value="">Chọn món</option>
                {foods
                  .filter((food) => !food.archived)
                  .map((food) => (
                    <option value={food.id} key={food.id}>
                      {food.name}
                    </option>
                  ))}
              </select>
            </label>
            <div className="field-grid two">
              <label className="field">
                <span>Lượng ăn</span>
                <input
                  type="number"
                  min="0.01"
                  max="1000000"
                  step="any"
                  disabled={locked}
                  value={item.quantity ?? ''}
                  onFocus={() => {
                    editingStart.current = draft
                  }}
                  onChange={(event) =>
                    edit(item.id, {
                      quantity: event.target.value === '' ? null : Number(event.target.value),
                    })
                  }
                  onBlur={() => {
                    if (draft && editingStart.current)
                      logChange(draft, 'Sửa lượng dòng: ' + item.id, editingStart.current)
                    editingStart.current = null
                  }}
                />
              </label>
              <label className="field">
                <span>Đơn vị</span>
                <select
                  disabled={locked}
                  value={item.unit ?? ''}
                  onChange={(event) => {
                    if (!event.target.value) return
                    const next = editDraftItem(draft, item.id, {
                      unit: event.target.value as 'g' | 'ml' | 'serving',
                    })
                    logChange(next, 'Đổi đơn vị dòng: ' + item.id)
                    setDraft(next)
                  }}
                >
                  <option value="">Chọn đơn vị</option>
                  <option value="g">g</option>
                  <option value="ml">ml</option>
                  <option value="serving">Khẩu phần</option>
                </select>
              </label>
            </div>
            <small>
              {item.source === 'library' ? 'Số liệu thư viện' : 'AI ước tính'}
              {item.quantityOrigin === 'estimated' ? ' · Lượng ước tính' : ''}
              {item.preparation ? ' · ' + item.preparation : ''}
              {item.basisQuantity && item.basisUnit
                ? ' · Cơ sở ' + number(item.basisQuantity) + ' ' + item.basisUnit
                : ''}
            </small>
            {nutrition ? (
              <>
                <strong>
                  {item.source === 'ai-estimate' ? '≈ ' : ''}
                  {number(nutrition.kcal, 0)} kcal
                </strong>
                <MacroValues nutrition={nutrition} />
              </>
            ) : (
              <p className="field-help">Chưa đủ nguồn hoặc lượng để tính dòng này.</p>
            )}
            {item.assumptions.length > 0 && (
              <p className="field-help">{item.assumptions.join(' · ')}</p>
            )}
            {item.source !== 'library' && item.resolution?.status === 'new' && (
              <p className="field-help">
                Món mới đang là bản nháp ước tính; chưa hỗ trợ ghi trực tiếp. Bạn có thể chọn một
                món đã lưu ở trên.
              </p>
            )}
          </article>
        )
      })}
      {draft && (
        <label className="field">
          <span>Ngày ghi nhật ký</span>
          <input
            type="date"
            disabled={locked}
            value={draft.date}
            onChange={(event) => {
              try {
                const next = parseFoodDraft({ ...draft, date: event.target.value })
                logChange(next, 'Đổi ngày bản nháp')
                setDraft(next)
              } catch {
                setError('Chọn ngày hợp lệ.')
              }
            }}
          />
        </label>
      )}
      {draft && totals && draft.items.length > 0 && (
        <div className="entry-preview">
          <span>
            {draft.date} ·{' '}
            {totals.missing
              ? 'Tổng phần tính được; còn ' + totals.missing + ' dòng thiếu'
              : 'Tổng bản nháp'}
          </span>
          <strong>{number(totals.total.kcal, 0)} kcal</strong>
          <MacroValues nutrition={totals.total} />
        </div>
      )}
      {draft && chosenTotals && draft.items.length > 0 && (
        <>
          <p className="field-help">
            {chosen.length} món thư viện đã chọn · {number(chosenTotals.total.kcal, 0)} kcal.
            {draft.items.length > chosen.length
              ? ' ' + (draft.items.length - chosen.length) + ' dòng còn lại không được ghi.'
              : ''}
          </p>
          {text.trim() && (
            <p className="field-help">Cập nhật bản nháp để áp dụng câu vừa nhập trước khi ghi.</p>
          )}
          <button
            type="button"
            className="button primary"
            disabled={locked || !chosen.length || !!text.trim()}
            onClick={() => void save()}
          >
            <Check size={17} />
            {saving
              ? 'Đang lưu…'
              : 'Thêm ' +
                chosen.length +
                ' món vào ngày ' +
                draft.date.split('-').reverse().join('/')}
          </button>
        </>
      )}
      {logError && (
        <p className="form-error" role="alert">
          {logError}
        </p>
      )}
    </section>
  )
}

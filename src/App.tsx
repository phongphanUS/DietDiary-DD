import { newId } from './domain/id.ts'
import { NATIVE_BACK_EVENT } from './domain/native-auth.ts'
import { useEffect, useRef, useState } from 'react'
import {
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  CalendarDays,
  Check,
  ChevronLeft,
  ChevronRight,
  Flame,
  Info,
  Leaf,
  LogOut,
  Pencil,
  Plus,
  RotateCcw,
  RefreshCw,
  Search,
  Sparkles,
  Target,
  Trash2,
  X,
} from 'lucide-react'
import type { AppState, DailyTarget, DiaryEntry, Food } from './domain/model.ts'
import {
  dayTotal,
  localDate,
  makeEntry,
  scaleNutrition,
  shiftDate,
  targetForDate,
} from './domain/nutrition.ts'
import { EMPTY_STATE, sampleState } from './data/sample.ts'
import { loadState, saveState } from './data/storage.ts'
import { Empty, FoodIcon, MacroValues, Modal } from './components/common.tsx'
import { basisLabel, number, unitLabel } from './domain/format.ts'
import EntryDialog from './components/EntryDialog.tsx'
import FoodEditor from './components/FoodEditor.tsx'
import CreateFood from './components/CreateFood.tsx'
import Targets from './components/Targets.tsx'
import { SaveFeedback } from './components/save-feedback.ts'
import type { PhotoChange } from './components/PhotoPicker.tsx'
import type { PhotoStorage } from './data/supabase/photos.ts'
import { FoodPhotoStorage } from './components/food-photo-context.ts'
import { photoDataUrl } from './data/image-file.ts'
import type { LibraryEntryInput } from './domain/library-sentence.ts'
import { LABEL_SOURCE } from '../supabase/functions/_shared/nutrition-label.ts'

type Page = 'diary' | 'library' | 'targets' | 'create'
type EntryAction = { food?: Food; entry?: DiaryEntry }
type ConfirmAction = 'empty' | 'sample' | { entryId: string } | { foodId: string }
const navItems = [
  { id: 'diary' as const, label: 'Nhật ký', icon: CalendarDays },
  { id: 'library' as const, label: 'Thư viện món', icon: BookOpen },
  { id: 'targets' as const, label: 'Mục tiêu', icon: Target },
]

function displayDate(date: string) {
  return new Intl.DateTimeFormat('vi-VN', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(`${date}T12:00:00Z`))
}

export type OnlineMode = {
  account: { name: string; email: string }
  initialState: AppState
  save: (next: AppState, before: AppState) => Promise<AppState>
  refresh: () => void
  logout: () => void
  photos: PhotoStorage
  addEntries: (items: LibraryEntryInput[]) => Promise<AppState>
  analyzeFoodDraft: import('../supabase/functions/_shared/food-draft.ts').AnalyzeFoodDraft
  scanLabel?: import('../supabase/functions/_shared/nutrition-label.ts').ScanLabel
}

export default function App({ online }: { online?: OnlineMode }) {
  const accountName = online?.account.name || online?.account.email || 'Tài khoản Google'
  const accountInitial = Array.from(online ? accountName : 'D')[0]?.toLocaleUpperCase('vi')
  const [loaded] = useState(() =>
    online ? { state: online.initialState, notice: '' } : loadState(localDate()),
  )
  const [state, setState] = useState<AppState>(loaded.state)
  const [notice, setNotice] = useState(loaded.notice)
  const [page, setPage] = useState<Page>('diary')
  const [date, setDate] = useState(localDate())
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState('all')
  const [entryAction, setEntryAction] = useState<EntryAction | null>(null)
  const [editingFood, setEditingFood] = useState<Food | null>(null)
  const [confirm, setConfirm] = useState<ConfirmAction | null>(null)
  const [toast, setToast] = useState('')
  const [previousState, setPreviousState] = useState<AppState | null>(null)
  const [about, setAbout] = useState(false)
  const [saving, setSaving] = useState(false)
  const savingRef = useRef(false)
  const [saveError, setSaveError] = useState('')
  useEffect(() => {
    const back = (event: Event) => {
      if (saving) event.preventDefault()
      else if (about) {
        event.preventDefault()
        setAbout(false)
      } else if (confirm) {
        event.preventDefault()
        setConfirm(null)
      } else if (editingFood) {
        event.preventDefault()
        setEditingFood(null)
      } else if (entryAction) {
        event.preventDefault()
        setEntryAction(null)
      } else if (page !== 'diary') {
        event.preventDefault()
        setPage(page === 'create' ? 'library' : 'diary')
      }
    }
    window.addEventListener(NATIVE_BACK_EVENT, back)
    return () => window.removeEventListener(NATIVE_BACK_EVENT, back)
  }, [saving, about, confirm, editingFood, entryAction, page])
  useEffect(() => {
    if (!toast) return
    const timer = window.setTimeout(() => setToast(''), 5000)
    return () => window.clearTimeout(timer)
  }, [toast])
  const foods = state.foods.filter((f) => !f.archived)
  const entries = state.entries.filter((e) => e.date === date)
  const total = dayTotal(state.entries, date)
  const target = targetForDate(state.targets, date)
  const currentTarget = targetForDate(state.targets, localDate())
  const remaining = target ? target.nutrition.kcal - total.kcal : 0
  const percent =
    target && target.nutrition.kcal > 0
      ? Math.min(100, (total.kcal / target.nutrition.kcal) * 100)
      : 0
  const filteredFoods = foods.filter(
    (f) =>
      f.name.toLocaleLowerCase('vi').includes(search.toLocaleLowerCase('vi')) &&
      (filter === 'all' || f.basisUnit === filter),
  )

  async function commit(next: AppState, message: string, lockHeld = false) {
    if (savingRef.current && !lockHeld) return false
    if (online) {
      savingRef.current = true
      setSaving(true)
      setSaveError('')
      try {
        const saved = await online.save(next, state)
        setState(saved)
        setToast(message)
        return true
      } catch (error) {
        setSaveError(error instanceof Error ? error.message : 'Chưa lưu được. Hãy thử lại.')
        return false
      } finally {
        savingRef.current = false
        setSaving(false)
      }
    }
    if (
      notice &&
      !window.confirm(
        'Không đọc được dữ liệu thử cũ. Lưu thay đổi này sẽ thay dữ liệu cũ bằng trạng thái hiện tại. Tiếp tục?',
      )
    )
      return false
    const persisted = saveState(next)
    setPreviousState(state)
    setState(next)
    if (persisted) {
      setNotice('')
      setToast(message)
    } else
      setToast(
        'Thay đổi chỉ giữ trong phiên này: trình duyệt không cho lưu hoặc đã hết dung lượng.',
      )
    return true
  }
  function undo() {
    if (!previousState) return
    const persisted = saveState(previousState)
    setState(previousState)
    setPreviousState(null)
    setToast(
      persisted
        ? 'Đã hoàn tác thay đổi gần nhất.'
        : 'Đã hoàn tác trong phiên này; chưa lưu được trên trình duyệt.',
    )
  }
  async function saveFood(food: Food, photo?: PhotoChange): Promise<boolean> {
    if (savingRef.current) return false
    const oldFood = state.foods.find((value) => value.id === food.id)
    let nextFood = food
    if (photo) {
      savingRef.current = true
      setSaving(true)
      setSaveError('')
      try {
        if ('file' in photo) {
          nextFood = online
            ? {
                ...food,
                photoPath: await online.photos.upload(food.id, photo.imageId, photo.file),
                photoDataUrl: undefined,
              }
            : { ...food, photoPath: undefined, photoDataUrl: await photoDataUrl(photo.file) }
        } else nextFood = { ...food, photoPath: null, photoDataUrl: undefined }
      } catch (error) {
        setSaveError(
          error instanceof Error ? error.message : 'Chưa lưu được ảnh. Nội dung món vẫn được giữ.',
        )
        savingRef.current = false
        setSaving(false)
        return false
      }
    }
    const exists = state.foods.some((f) => f.id === food.id)
    const nextFoods = exists
      ? state.foods.map((f) => (f.id === food.id ? nextFood : f))
      : [...state.foods, nextFood]
    if (
      await commit(
        { ...state, foods: nextFoods },
        exists ? 'Đã sửa món. Nhật ký cũ giữ nguyên số liệu.' : 'Đã lưu món vào thư viện.',
        !!photo,
      )
    ) {
      setEditingFood(null)
      setPage('library')
      if (online && oldFood?.photoPath && oldFood.photoPath !== nextFood.photoPath) {
        try {
          await online.photos.remove(oldFood.photoPath)
        } catch {
          setToast('Đã lưu món. Ảnh cũ chưa được dọn khỏi Storage.')
        }
      }
      if (!online && photo) {
        savingRef.current = false
        setSaving(false)
      }
      return true
    }
    if (!online && photo) {
      savingRef.current = false
      setSaving(false)
    }
    return false
  }
  async function saveEntry(food: Food, quantity: number, selectedDate: string, entryId?: string) {
    const exists = state.entries.some((e) => e.id === entryId)
    const entry = makeEntry(food, quantity, selectedDate, entryId ?? newId())
    const next = exists
      ? state.entries.map((e) => (e.id === entryId ? { ...entry, createdAt: e.createdAt } : e))
      : [...state.entries, entry]
    if (
      await commit(
        { ...state, entries: next },
        exists ? 'Đã cập nhật món trong nhật ký.' : 'Đã thêm món vào nhật ký.',
      )
    ) {
      setEntryAction(null)
      setDate(selectedDate)
      setPage('diary')
    }
  }
  function saveTarget(value: DailyTarget) {
    const existing = state.targets.find((t) => t.effectiveFrom === value.effectiveFrom)
    const target = { ...value, id: existing?.id ?? value.id }
    commit(
      {
        ...state,
        targets: [...state.targets.filter((t) => t.effectiveFrom !== value.effectiveFrom), target],
      },
      'Đã lưu mục tiêu và ngày áp dụng.',
    )
  }
  async function saveEntries(items: LibraryEntryInput[]): Promise<boolean> {
    if (savingRef.current || !items.length) return false
    if (!online) {
      const entries = items.map((item) => {
        const food = state.foods.find((value) => value.id === item.foodId && !value.archived)
        if (!food) throw new Error('Món không có trong thư viện.')
        return makeEntry(food, item.quantity, item.date, item.id)
      })
      const saved = await commit(
        {
          ...state,
          entries: [
            ...state.entries.filter((entry) => !entries.some((value) => value.id === entry.id)),
            ...entries,
          ],
        },
        `Đã thêm ${items.length} món vào nhật ký.`,
      )
      if (saved) {
        setEntryAction(null)
        setDate(items[0].date)
        setPage('diary')
      }
      return saved
    }
    savingRef.current = true
    setSaving(true)
    setSaveError('')
    try {
      const saved = await online.addEntries(items)
      setState(saved)
      setEntryAction(null)
      setDate(items[0].date)
      setPage('diary')
      setToast(`Đã thêm ${items.length} món vào nhật ký.`)
      return true
    } catch (error) {
      setSaveError(
        error instanceof Error ? error.message : 'Chưa lưu được nhóm món. Bản nháp vẫn được giữ.',
      )
      return false
    } finally {
      savingRef.current = false
      setSaving(false)
    }
  }
  async function runConfirm() {
    if (!confirm) return
    let next: AppState, message: string
    if (confirm === 'empty') {
      next = structuredClone(EMPTY_STATE)
      message = 'Đã bắt đầu với thư viện và nhật ký trống.'
    } else if (confirm === 'sample') {
      next = sampleState(localDate())
      message = 'Đã tải lại dữ liệu minh họa.'
    } else if ('entryId' in confirm) {
      next = { ...state, entries: state.entries.filter((e) => e.id !== confirm.entryId) }
      message = 'Đã xóa dòng nhật ký.'
    } else {
      next = {
        ...state,
        foods: state.foods.map((f) => (f.id === confirm.foodId ? { ...f, archived: true } : f)),
      }
      message = 'Đã ẩn món khỏi thư viện. Nhật ký vẫn được giữ.'
    }
    if (await commit(next, message)) {
      setConfirm(null)
      if (confirm === 'empty' || confirm === 'sample') setDate(localDate())
    }
  }
  const confirmTitle =
    confirm === 'empty'
      ? 'Bắt đầu từ thư viện trống?'
      : confirm === 'sample'
        ? 'Tải lại dữ liệu mẫu?'
        : confirm && 'entryId' in confirm
          ? 'Xóa món khỏi ngày này?'
          : 'Ẩn món khỏi thư viện?'

  return (
    <FoodPhotoStorage.Provider value={online?.photos}>
      <SaveFeedback.Provider value={{ error: saveError, saving }}>
        <div className="app-shell" aria-busy={saving} inert={saving}>
          <a className="skip-link" href="#main">
            Đến nội dung chính
          </a>
          <aside className="sidebar">
            <button
              className="brand"
              onClick={() => setPage('diary')}
              aria-label="DietDiary — mở nhật ký"
            >
              <span className="brand-symbol">
                <Leaf size={23} strokeWidth={1.8} />
              </span>
              <span>DietDiary</span>
            </button>
            <div className="nav-label">ĐIỀU HƯỚNG</div>
            <nav aria-label="Điều hướng chính">
              {navItems.map((item) => (
                <button
                  key={item.id}
                  aria-current={
                    page === item.id || (page === 'create' && item.id === 'library')
                      ? 'page'
                      : undefined
                  }
                  className={`nav-item ${page === item.id || (page === 'create' && item.id === 'library') ? 'active' : ''}`}
                  onClick={() => setPage(item.id)}
                >
                  <item.icon size={19} strokeWidth={1.7} />
                  <span>{item.label}</span>
                  {item.id === 'library' && <small>{foods.length}</small>}
                </button>
              ))}
            </nav>
            <div className="sidebar-bottom">
              <button className="profile-button" onClick={() => setAbout(true)}>
                <span className="avatar" aria-hidden="true">
                  {accountInitial}
                </span>
                <span>
                  <strong>{online ? accountName : 'Bản demo'}</strong>
                  <small>
                    {online ? online.account.email || 'Tài khoản Google' : 'Dữ liệu trải nghiệm'}
                  </small>
                </span>
                <Info size={16} />
              </button>
            </div>
          </aside>
          <div className="workspace">
            <header className="topbar">
              <div className="breadcrumb">
                Không gian cá nhân<span>/</span>
                <strong>
                  {page === 'create' ? 'Thêm món' : navItems.find((n) => n.id === page)?.label}
                </strong>
              </div>
              <button className="demo-badge" onClick={() => setAbout(true)}>
                <i />
                {online ? 'Lưu trực tuyến' : 'Bản demo'}
                <ArrowUpRight size={13} />
              </button>
              {online && (
                <div className="online-actions">
                  <button
                    className="account-chip"
                    onClick={() => setAbout(true)}
                    aria-label={`Tài khoản: ${accountName}${online.account.email ? `, ${online.account.email}` : ''}`}
                  >
                    <span className="avatar" aria-hidden="true">
                      {accountInitial}
                    </span>
                    <span>{accountName}</span>
                  </button>
                  <button
                    className="icon-button"
                    aria-label="Tải lại dữ liệu"
                    title="Tải lại dữ liệu"
                    onClick={() => {
                      const hasForm =
                        page === 'create' || page === 'targets' || entryAction || editingFood
                      if (
                        hasForm &&
                        !window.confirm(
                          'Tải lại sẽ đóng biểu mẫu và bỏ nội dung chưa lưu. Tiếp tục?',
                        )
                      )
                        return
                      online.refresh()
                    }}
                  >
                    <RefreshCw size={18} aria-hidden="true" />
                  </button>
                  <button
                    className="icon-button"
                    onClick={online.logout}
                    aria-label="Đăng xuất"
                    title="Đăng xuất"
                  >
                    <LogOut size={18} aria-hidden="true" />
                  </button>
                </div>
              )}
            </header>
            <main id="main" className="main-content">
              {notice && (
                <div className="notice" role="alert">
                  <Info size={18} />
                  <p>{notice}</p>
                </div>
              )}
              {page === 'diary' && (
                <>
                  <div className="page-heading">
                    <div>
                      <h1>{date === localDate() ? 'Nhật ký hôm nay' : 'Nhật ký của bạn'}</h1>
                    </div>
                    <button className="button primary" onClick={() => setEntryAction({})}>
                      <Plus size={19} />
                      Thêm món
                    </button>
                  </div>
                  <div className="date-toolbar">
                    <div className="date-controls">
                      <button
                        className="icon-button"
                        aria-label="Ngày trước"
                        onClick={() => setDate(shiftDate(date, -1))}
                      >
                        <ChevronLeft size={19} />
                      </button>
                      <label className="date-picker">
                        <CalendarDays size={17} />
                        <span>{displayDate(date)}</span>
                        <input
                          aria-label="Chọn ngày nhật ký"
                          type="date"
                          value={date}
                          onInput={(e) => {
                            if (e.currentTarget.value) setDate(e.currentTarget.value)
                          }}
                          onChange={(e) => {
                            if (e.target.value) setDate(e.target.value)
                          }}
                        />
                      </label>
                      <button
                        className="icon-button"
                        aria-label="Ngày sau"
                        onClick={() => setDate(shiftDate(date, 1))}
                      >
                        <ChevronRight size={19} />
                      </button>
                    </div>
                    <button
                      className={`today-button ${date === localDate() ? 'is-today' : ''}`}
                      onClick={() => setDate(localDate())}
                    >
                      Hôm nay
                    </button>
                  </div>
                  <div className="diary-layout">
                    <div className="diary-main">
                      <section className="panel overview-panel" aria-label="Tổng dinh dưỡng ngày">
                        <div className="overview-copy">
                          <p className="section-kicker">
                            <Flame size={16} />
                            NĂNG LƯỢNG ĐÃ NẠP
                          </p>
                          <div className="calorie-number">
                            {number(total.kcal, 0)}
                            <span>kcal</span>
                          </div>
                          <p>
                            {target ? (
                              <>
                                trong mục tiêu{' '}
                                <strong>{number(target.nutrition.kcal, 0)} kcal</strong> hôm nay
                              </>
                            ) : (
                              'Bạn chưa đặt mục tiêu cho ngày này.'
                            )}
                          </p>
                          <div className="overview-divider" />
                          <div className="remaining">
                            <span className="status-dot" />
                            <span>
                              {target ? (
                                remaining >= 0 ? (
                                  <>
                                    Còn <strong>{number(remaining, 0)} kcal</strong> so với mục tiêu
                                  </>
                                ) : (
                                  <>
                                    Cao hơn mục tiêu <strong>{number(-remaining, 0)} kcal</strong>
                                  </>
                                )
                              ) : (
                                <button className="text-button" onClick={() => setPage('targets')}>
                                  Thiết lập mục tiêu
                                  <ArrowRight size={14} />
                                </button>
                              )}
                            </span>
                          </div>
                        </div>
                        <div className="ring-wrap">
                          <div
                            className="calorie-ring"
                            style={{
                              background: `conic-gradient(var(--accent) ${percent}%, var(--ring-track) 0)`,
                            }}
                          >
                            <div className="ring-inner">
                              <Leaf size={24} strokeWidth={1.5} />
                              <strong>{target ? `${number(percent, 0)}%` : '—'}</strong>
                              <span>{target ? 'mục tiêu ngày' : 'chưa có mục tiêu'}</span>
                            </div>
                          </div>
                        </div>
                      </section>
                      <div className="macro-grid">
                        {(
                          [
                            { key: 'protein', label: 'Protein', short: 'P' },
                            { key: 'carbs', label: 'Carbs', short: 'C' },
                            { key: 'fat', label: 'Fat', short: 'F' },
                          ] as const
                        ).map((item) => {
                          const amount = total[item.key],
                            goal = target?.nutrition[item.key]
                          return (
                            <section className={`panel macro-card ${item.key}`} key={item.key}>
                              <div className="macro-card-head">
                                <span>
                                  <i />
                                  {item.label}
                                </span>
                                <small>{item.short}</small>
                              </div>
                              <div className="macro-number">
                                <strong>{number(amount)}</strong>
                                <span>g{goal !== undefined ? <> / {number(goal)} g</> : ''}</span>
                              </div>
                              <div
                                className="progress-track"
                                role="progressbar"
                                aria-label={`${item.label} so với mục tiêu`}
                                aria-valuemin={0}
                                aria-valuemax={goal && goal > 0 ? goal : 100}
                                aria-valuenow={goal && goal > 0 ? Math.min(goal, amount) : 0}
                                aria-valuetext={`${number(amount)} gram${goal !== undefined ? ` trên ${number(goal)} gram` : ', chưa có mục tiêu'}`}
                              >
                                <i
                                  style={{
                                    width: `${goal && goal > 0 ? Math.min(100, (amount / goal) * 100) : 0}%`,
                                  }}
                                />
                              </div>
                              <small className="macro-foot">
                                {goal === undefined
                                  ? 'Chưa đặt mục tiêu'
                                  : goal === 0
                                    ? 'Mục tiêu 0 g'
                                    : amount > goal
                                      ? `Cao hơn ${number(amount - goal)} g`
                                      : `Còn ${number(goal - amount)} g`}
                              </small>
                            </section>
                          )
                        })}
                      </div>
                      <section className="panel diary-list">
                        <div className="section-head">
                          <div>
                            <h2>
                              Món đã ăn <span className="count-badge">{entries.length}</span>
                            </h2>
                            <p>Chi tiết từng món trong ngày của bạn.</p>
                          </div>
                          <button className="text-button" onClick={() => setEntryAction({})}>
                            <Plus size={16} />
                            Thêm món
                          </button>
                        </div>
                        {entries.length ? (
                          <>
                            <div className="diary-column-labels">
                              <span>MÓN / LƯỢNG ĂN</span>
                              <span>PROTEIN</span>
                              <span>CARBS</span>
                              <span>FAT</span>
                              <span>KCAL</span>
                              <span />
                            </div>
                            {entries.map((entry) => {
                              const n = scaleNutrition(entry.snapshot, entry.quantity)
                              return (
                                <div className="diary-row" key={entry.id}>
                                  <div className="diary-food">
                                    <FoodIcon
                                      food={entry.snapshot}
                                      photoFrom={state.foods.find(
                                        (food) => food.id === entry.snapshot.id,
                                      )}
                                    />
                                    <div>
                                      <strong>{entry.snapshot.name}</strong>
                                      <p>
                                        {number(entry.quantity)} {unitLabel(entry.snapshot)}
                                        {entry.snapshot.source !== 'manual' && (
                                          <span className="sample-label">
                                            {entry.snapshot.source === 'sample'
                                              ? 'Mẫu'
                                              : 'Ước tính mẫu'}
                                          </span>
                                        )}
                                      </p>
                                    </div>
                                  </div>
                                  <span className="row-macro protein">
                                    <small>P </small>
                                    {number(n.protein)}
                                    <em>g</em>
                                  </span>
                                  <span className="row-macro carbs">
                                    <small>C </small>
                                    {number(n.carbs)}
                                    <em>g</em>
                                  </span>
                                  <span className="row-macro fat">
                                    <small>F </small>
                                    {number(n.fat)}
                                    <em>g</em>
                                  </span>
                                  <strong className="row-kcal">
                                    {number(n.kcal, 0)}
                                    <small>kcal</small>
                                  </strong>
                                  <div className="row-actions">
                                    <button
                                      className="icon-button"
                                      aria-label={`Sửa ${entry.snapshot.name}`}
                                      onClick={() => setEntryAction({ entry })}
                                    >
                                      <Pencil size={15} />
                                    </button>
                                    <button
                                      className="icon-button"
                                      aria-label={`Xóa ${entry.snapshot.name}`}
                                      onClick={() => setConfirm({ entryId: entry.id })}
                                    >
                                      <Trash2 size={15} />
                                    </button>
                                  </div>
                                </div>
                              )
                            })}
                            <div className="diary-total">
                              <span>Tổng ngày</span>
                              <span>{number(total.protein)} g</span>
                              <span>{number(total.carbs)} g</span>
                              <span>{number(total.fat)} g</span>
                              <strong>{number(total.kcal, 0)}</strong>
                              <span />
                            </div>
                          </>
                        ) : (
                          <Empty icon={<BookOpen size={30} />} title="Chưa có món trong ngày này">
                            <button className="button primary" onClick={() => setEntryAction({})}>
                              <Plus size={17} />
                              Thêm món
                            </button>
                          </Empty>
                        )}
                      </section>
                      <p className="bottom-caption">
                        <span />
                        <span>
                          {online
                            ? 'Nhật ký lưu riêng theo tài khoản. Tải lại dữ liệu để cập nhật thay đổi từ thiết bị khác.'
                            : 'Demo lưu riêng trên trình duyệt này. Về trang chính để đăng nhập và dùng dữ liệu online.'}
                        </span>
                      </p>
                    </div>
                    <aside className="diary-aside">
                      <section className="panel quick-panel">
                        <div className="section-head">
                          <h2>Thêm từ thư viện</h2>
                          <BookOpen size={19} strokeWidth={1.5} />
                        </div>
                        {foods.slice(0, 4).map((food) => (
                          <button
                            className="quick-food"
                            key={food.id}
                            onClick={() => setEntryAction({ food })}
                          >
                            <FoodIcon food={food} />
                            <span>
                              <strong>{food.name}</strong>
                              <small>
                                {basisLabel(food)} · {number(food.nutrition.kcal, 0)} kcal
                              </small>
                            </span>
                            <span className="quick-plus">
                              <Plus size={16} />
                            </span>
                          </button>
                        ))}
                        {!foods.length && (
                          <p className="aside-description">Chưa có món trong thư viện.</p>
                        )}
                        <button className="library-link" onClick={() => setPage('library')}>
                          Mở thư viện món
                          <ArrowRight size={16} />
                        </button>
                      </section>
                    </aside>
                  </div>
                </>
              )}
              {page === 'library' && (
                <>
                  <div className="page-heading">
                    <div>
                      <h1>Thư viện món ăn</h1>
                    </div>
                    <button className="button primary" onClick={() => setPage('create')}>
                      <Plus size={18} />
                      Tạo món mới
                    </button>
                  </div>
                  <div className="library-toolbar">
                    <label className="search-box">
                      <Search size={18} />
                      <input
                        aria-label="Tìm món trong thư viện"
                        placeholder="Tìm món ăn"
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                      />
                    </label>
                    <span className="library-count">{foods.length} món trong thư viện</span>
                  </div>
                  <div className="filter-tabs" role="group" aria-label="Lọc theo đơn vị">
                    {[
                      ['all', 'Tất cả'],
                      ['g', 'Theo gram'],
                      ['ml', 'Theo ml'],
                      ['serving', 'Theo khẩu phần'],
                    ].map(([id, label]) => (
                      <button
                        key={id}
                        className={filter === id ? 'active' : ''}
                        aria-pressed={filter === id}
                        onClick={() => setFilter(id)}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                  <div className="food-grid">
                    {filteredFoods.map((food) => (
                      <article className="panel food-card" key={food.id}>
                        <div className="food-card-top">
                          <FoodIcon food={food} />
                          <span className={`tag ${food.source === 'manual' ? 'neutral' : 'amber'}`}>
                            {food.description.startsWith(LABEL_SOURCE)
                              ? 'Nhãn dinh dưỡng'
                              : food.source === 'sample'
                                ? 'Số liệu mẫu'
                                : food.source === 'estimate-demo'
                                  ? 'Ước tính mẫu'
                                  : 'Bạn đã nhập'}
                          </span>
                        </div>
                        <h2>{food.name}</h2>
                        <p className="food-description">
                          {food.description || 'Món trong thư viện cá nhân của bạn.'}
                        </p>
                        <div className="food-calories">
                          <strong>{number(food.nutrition.kcal, 0)}</strong>
                          <span>kcal / {basisLabel(food)}</span>
                        </div>
                        <MacroValues nutrition={food.nutrition} compact />
                        <div className="food-card-actions">
                          <button className="text-button" onClick={() => setEntryAction({ food })}>
                            <Plus size={17} />
                            Ghi món này
                          </button>
                          <div>
                            <button
                              className="icon-button"
                              aria-label={`Sửa món thư viện ${food.name}`}
                              onClick={() => setEditingFood(food)}
                            >
                              <Pencil size={16} />
                            </button>
                            <button
                              className="icon-button"
                              aria-label={`Ẩn ${food.name}`}
                              onClick={() => setConfirm({ foodId: food.id })}
                            >
                              <Trash2 size={16} />
                            </button>
                          </div>
                        </div>
                      </article>
                    ))}
                  </div>
                  {!filteredFoods.length && (
                    <section className="panel">
                      <Empty
                        icon={<BookOpen size={30} />}
                        title={
                          search || filter !== 'all' ? 'Không có món phù hợp' : 'Thư viện trống'
                        }
                      >
                        {search || filter !== 'all'
                          ? 'Thử tên khác hoặc đổi bộ lọc.'
                          : 'Thêm món bạn thường ăn để dùng lại trong nhật ký.'}
                        <button className="button primary" onClick={() => setPage('create')}>
                          <Plus size={17} />
                          Tạo món đầu tiên
                        </button>
                      </Empty>
                    </section>
                  )}
                  {!online && (
                    <div className="prototype-tools">
                      <span>
                        <Info size={15} />
                        Dữ liệu mẫu chỉ để thử giao diện, không phải thư viện thực tế của bạn.
                      </span>
                      <div>
                        <button className="text-button" onClick={() => setConfirm('empty')}>
                          Bắt đầu trống
                        </button>
                        <button className="text-button" onClick={() => setConfirm('sample')}>
                          <RotateCcw size={14} />
                          Tải lại mẫu
                        </button>
                      </div>
                    </div>
                  )}
                </>
              )}
              {page === 'create' && (
                <CreateFood
                  onSave={saveFood}
                  onBack={() => setPage('library')}
                  scanLabel={online?.scanLabel}
                />
              )}
              {page === 'targets' && <Targets target={currentTarget} onSave={saveTarget} />}
            </main>
          </div>
          <nav className="mobile-nav" aria-label="Điều hướng trên điện thoại">
            {navItems.map((item) => (
              <button
                key={item.id}
                aria-current={
                  page === item.id || (page === 'create' && item.id === 'library')
                    ? 'page'
                    : undefined
                }
                className={
                  page === item.id || (page === 'create' && item.id === 'library') ? 'active' : ''
                }
                onClick={() => setPage(item.id)}
              >
                <item.icon size={20} />
                <span>{item.label}</span>
              </button>
            ))}
          </nav>
          {entryAction && (
            <EntryDialog
              foods={state.foods}
              date={date}
              initialFood={entryAction.food}
              entry={entryAction.entry}
              onSave={saveEntry}
              onSaveBatch={saveEntries}
              analyze={online?.analyzeFoodDraft}
              onClose={() => setEntryAction(null)}
              onCreate={() => {
                setEntryAction(null)
                setPage('create')
              }}
            />
          )}
          {editingFood && (
            <Modal
              title="Sửa món trong thư viện"
              subtitle="Các dòng nhật ký cũ giữ nguyên số liệu."
              onClose={() => setEditingFood(null)}
            >
              <FoodEditor
                initial={editingFood}
                onSave={saveFood}
                onCancel={() => setEditingFood(null)}
              />
            </Modal>
          )}
          {confirm && (
            <Modal title={confirmTitle} onClose={() => setConfirm(null)}>
              <p className="confirmation-copy">
                {confirm === 'empty' || confirm === 'sample'
                  ? 'Thao tác này thay toàn bộ món, nhật ký và mục tiêu đang thử trên trình duyệt này. Các thay đổi bạn vừa nhập sẽ mất.'
                  : 'entryId' in confirm
                    ? 'Chỉ xóa dòng này khỏi nhật ký. Món vẫn còn trong thư viện.'
                    : 'Món sẽ không xuất hiện trong thư viện. Các dòng đã ghi trước đây vẫn được giữ.'}
              </p>
              <div className="form-actions">
                <button className="button secondary" onClick={() => setConfirm(null)}>
                  Hủy
                </button>
                <button className="button primary" onClick={runConfirm}>
                  Xác nhận
                </button>
              </div>
            </Modal>
          )}
          {about && (
            <Modal
              title={online ? 'Tài khoản của bạn' : 'Bản mẫu DietDiary'}
              subtitle={
                online
                  ? 'Nhật ký được lưu theo tài khoản Google của bạn.'
                  : 'Để bạn kiểm tra giao diện và cách ghi món.'
              }
              onClose={() => setAbout(false)}
            >
              <div className="about-content">
                {online && (
                  <div className="account-summary">
                    <span className="avatar" aria-hidden="true">
                      {accountInitial}
                    </span>
                    <div>
                      <strong>{accountName}</strong>
                      <span>{online.account.email || 'Đăng nhập bằng Google'}</span>
                    </div>
                  </div>
                )}
                <p>
                  <Check size={17} />
                  {online
                    ? 'Thư viện, nhật ký và mục tiêu được lưu riêng trong tài khoản này.'
                    : 'Thêm/sửa/xóa nhật ký, lưu món và mục tiêu hoạt động trên trình duyệt này.'}
                </p>
                <p>
                  <Info size={17} />
                  {online
                    ? 'Thiết bị khác nhận dữ liệu khi tải lại. Đồng bộ tức thời chưa bật.'
                    : 'Demo chỉ lưu trên trình duyệt. Về trang chính để đăng nhập Google và lưu trực tuyến.'}
                </p>
                <p>
                  <Sparkles size={17} />
                  Ước tính món bằng AI chưa hoạt động. Ví dụ trứng chiên tính từ nguyên liệu.
                </p>
                {!online && (
                  <p>
                    <BookOpen size={17} />
                    Các món có nhãn “Mẫu” chỉ để thử giao diện. Bạn có thể bắt đầu trống trong Thư
                    viện.
                  </p>
                )}
              </div>
              <button className="button primary full" onClick={() => setAbout(false)}>
                Đóng
              </button>
            </Modal>
          )}
          {previousState && !toast && (
            <button className="undo-floating" onClick={undo}>
              <RotateCcw size={14} />
              Hoàn tác thay đổi gần nhất
            </button>
          )}
          {toast && (
            <div className="toast" role="status">
              <Check size={18} />
              <span>{toast}</span>
              {previousState && (
                <button className="text-button toast-undo" onClick={undo}>
                  Hoàn tác
                </button>
              )}
              <button
                className="icon-button"
                aria-label="Đóng thông báo"
                onClick={() => setToast('')}
              >
                <X size={16} />
              </button>
            </div>
          )}
          {saveError && (
            <div className="save-error" role="alert">
              <Info size={18} />
              <span>{saveError} Nội dung nhập vẫn được giữ.</span>
              <button
                className="icon-button"
                aria-label="Đóng lỗi lưu"
                onClick={() => setSaveError('')}
              >
                <X size={16} />
              </button>
            </div>
          )}
        </div>
        {saving && (
          <div className="saving-indicator" role="status">
            Đang lưu vào database…
          </div>
        )}
      </SaveFeedback.Provider>
    </FoodPhotoStorage.Provider>
  )
}

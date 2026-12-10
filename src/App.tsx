import { newId } from './domain/id.ts'
import { NATIVE_BACK_EVENT } from './domain/native-auth.ts'
import { useEffect, useMemo, useRef, useState } from 'react'
import {
  ArrowRight,
  Archive,
  BookOpen,
  CalendarDays,
  Check,
  ChevronLeft,
  ChevronRight,
  Info,
  Leaf,
  LogOut,
  Pencil,
  Plus,
  RotateCcw,
  RefreshCw,
  Search,
  Target,
  Trash2,
  X,
} from 'lucide-react'
import type { AppState, DailyTarget, DiaryEntry, Food, Unit } from './domain/model.ts'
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
import { cleanFoodDescription } from './domain/food-description.ts'
import UpdatePanel from './components/UpdatePanel.tsx'
import { checkUpdate, updatesSupported } from './platform/updates.ts'
import CatalogPage from './components/CatalogPage.tsx'
import CatalogEstimate from './components/CatalogEstimate.tsx'
import { searchDemoCatalog } from './data/demo-catalog.ts'
import {
  CatalogChangedError,
  type CatalogFood,
  type CatalogWrite,
  type SearchCatalog,
} from './domain/nutrition-catalog.ts'

type Page = 'diary' | 'library' | 'catalog' | 'targets' | 'create'
type EntryAction = { food?: Food; entry?: DiaryEntry; startDirect?: boolean }
type CatalogAction = {
  food: CatalogFood
  destination: CatalogWrite['destination']
  id: string
  needsReview?: boolean
}
type ConfirmAction = 'empty' | 'sample' | { entryId: string } | { foodId: string }
const macros = [
  { key: 'protein', label: 'Protein' },
  { key: 'carbs', label: 'Carbs' },
  { key: 'fat', label: 'Fat' },
] as const
const navItems = [
  { id: 'diary' as const, label: 'Nhật ký', icon: CalendarDays },
  { id: 'library' as const, label: 'Thư viện món', icon: BookOpen },
  { id: 'catalog' as const, label: 'Tra cứu', icon: Search },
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
  hasPrivateCatalog?: () => Promise<boolean>
  searchCatalog: SearchCatalog
  getCatalogFood: (id: string) => Promise<CatalogFood | null>
  saveCatalog: (request: CatalogWrite) => Promise<AppState>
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
  const pageRef = useRef(page)
  const mainRef = useRef<HTMLElement>(null)
  useEffect(() => {
    if (pageRef.current === page) return
    pageRef.current = page
    window.scrollTo(0, 0)
    mainRef.current?.focus({ preventScroll: true })
  }, [page])
  const [date, setDate] = useState(localDate())
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState('all')
  const [entryAction, setEntryAction] = useState<EntryAction | null>(null)
  const [catalogAction, setCatalogAction] = useState<CatalogAction | null>(null)
  const [editingFood, setEditingFood] = useState<Food | null>(null)
  const [confirm, setConfirm] = useState<ConfirmAction | null>(null)
  const [toast, setToast] = useState('')
  const [previousState, setPreviousState] = useState<AppState | null>(null)
  const [about, setAbout] = useState(false)
  const [updateVersion, setUpdateVersion] = useState('')
  useEffect(() => {
    if (!updatesSupported()) return
    let active = true
    void checkUpdate()
      .then((info) => {
        if (active && info.available) setUpdateVersion(info.version ?? '')
      })
      .catch(() => {})
    return () => {
      active = false
    }
  }, [])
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
      } else if (entryAction || catalogAction) {
        event.preventDefault()
        setEntryAction(null)
        setCatalogAction(null)
        setSaveError('')
      } else if (page !== 'diary') {
        event.preventDefault()
        setPage(page === 'create' ? 'library' : 'diary')
      }
    }
    window.addEventListener(NATIVE_BACK_EVENT, back)
    return () => window.removeEventListener(NATIVE_BACK_EVENT, back)
  }, [saving, about, confirm, editingFood, entryAction, catalogAction, page])
  useEffect(() => {
    if (!toast) return
    const timer = window.setTimeout(() => setToast(''), 5000)
    return () => window.clearTimeout(timer)
  }, [toast])
  const foods = useMemo(() => state.foods.filter((f) => !f.archived), [state.foods])
  const foodById = useMemo(() => new Map(state.foods.map((food) => [food.id, food])), [state.foods])
  const entries = state.entries.filter((e) => e.date === date)
  const sampleDay =
    entries.length > 0 && entries.every((entry) => entry.snapshot.source === 'sample')
  const sampleLibrary = foods.length > 0 && foods.every((food) => food.source === 'sample')
  const total = dayTotal(state.entries, date)
  const target = targetForDate(state.targets, date)
  const currentTarget = targetForDate(state.targets, localDate())
  const remaining = target ? target.nutrition.kcal - total.kcal : 0
  const calorieGoal = target?.nutrition.kcal
  const percent = calorieGoal ? (total.kcal / calorieGoal) * 100 : 0
  const searchTerm = search.trim().toLocaleLowerCase('vi')
  const filteredFoods = foods.filter(
    (f) =>
      f.name.toLocaleLowerCase('vi').includes(searchTerm) &&
      (filter === 'all' || f.basisUnit === filter),
  )
  const libraryFiltered = !!searchTerm || filter !== 'all'

  function refreshDiary() {
    if (!online) return
    if (
      (page === 'create' || page === 'targets' || entryAction || catalogAction || editingFood) &&
      !window.confirm('Tải lại sẽ bỏ nội dung chưa lưu. Bạn muốn tiếp tục?')
    )
      return
    online.refresh()
  }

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
  async function saveEntry(
    food: Food,
    quantity: number,
    selectedDate: string,
    entryId?: string,
    direct = false,
  ) {
    const exists = state.entries.find((e) => e.id === entryId)
    const entry: DiaryEntry = exists
      ? { ...exists, date: selectedDate, quantity }
      : {
          ...makeEntry(food, quantity, selectedDate, entryId ?? newId()),
          foodId: direct ? null : food.id,
        }
    const next = exists
      ? state.entries.map((e) => (e.id === entryId ? entry : e))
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
  function closeEntry() {
    setEntryAction(null)
    setCatalogAction(null)
    setSaveError('')
  }
  function openCatalogAction(food: CatalogFood, destination: CatalogWrite['destination']) {
    setSaveError('')
    setCatalogAction({ food, destination, id: newId() })
  }
  async function reviewCatalog() {
    if (!catalogAction || !online || savingRef.current) return
    savingRef.current = true
    setSaving(true)
    setSaveError('')
    try {
      const food = await online.getCatalogFood(catalogAction.food.id)
      if (!food) {
        setSaveError('Món hiện không khả dụng trong kho tra cứu.')
        return
      }
      setCatalogAction({ ...catalogAction, food, needsReview: false })
      setToast('Đã tải số liệu mới. Xem lại trước khi xác nhận.')
    } catch (error) {
      setSaveError(error instanceof Error ? error.message : 'Chưa tải được số liệu mới.')
    } finally {
      savingRef.current = false
      setSaving(false)
    }
  }
  async function saveCatalog(
    destination:
      | { destination: 'library' }
      | {
          destination: 'diary'
          date: string
          quantity: number
          unit: Unit
        },
  ) {
    if (!catalogAction || catalogAction.needsReview || savingRef.current) return
    const { id, food } = catalogAction
    const message =
      destination.destination === 'library'
        ? 'Đã thêm món. Mở Thư viện món để chỉnh theo ý bạn.'
        : 'Đã ghi món tra cứu vào nhật ký.'
    if (!online) {
      const next =
        destination.destination === 'library'
          ? { ...state, foods: [...state.foods, { ...food, id }] }
          : {
              ...state,
              entries: [
                ...state.entries,
                {
                  ...makeEntry(food, destination.quantity, destination.date, id),
                  foodId: null,
                },
              ],
            }
      if (!(await commit(next, message))) return
    } else {
      savingRef.current = true
      setSaving(true)
      setSaveError('')
      try {
        const saved = await online.saveCatalog({
          ...destination,
          id,
          selection: food.catalogOrigin,
        })
        setState(saved)
        setToast(message)
      } catch (error) {
        if (error instanceof CatalogChangedError)
          setCatalogAction({ ...catalogAction, needsReview: true })
        setSaveError(error instanceof Error ? error.message : 'Chưa lưu được món tra cứu.')
        return
      } finally {
        savingRef.current = false
        setSaving(false)
      }
    }
    closeEntry()
    if (destination.destination === 'library') {
      setFilter('all')
      setSearch('')
      setPage('library')
    } else {
      setDate(destination.date)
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
                    {updateVersion
                      ? `Có bản ${updateVersion}`
                      : online
                        ? 'Tài khoản'
                        : 'Dữ liệu mẫu'}
                  </small>
                </span>
                <Info size={16} />
              </button>
            </div>
          </aside>
          <div className="workspace">
            <header className="topbar">
              <span className="mobile-brand">
                <Leaf size={20} aria-hidden="true" />
                DietDiary
              </span>
              <button
                className="account-chip"
                onClick={() => setAbout(true)}
                aria-label={online ? `Tài khoản ${accountName}` : 'Thông tin bản demo'}
              >
                <span className="avatar" aria-hidden="true">
                  {accountInitial}
                </span>
                <span>
                  {updateVersion ? `Có bản ${updateVersion}` : online ? accountName : 'Bản demo'}
                </span>
              </button>
            </header>
            <main id="main" ref={mainRef} tabIndex={-1} className="main-content">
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
                      <h1>Nhật ký</h1>
                    </div>
                    <button className="button primary" onClick={() => setEntryAction({})}>
                      <Plus size={19} />
                      Ghi món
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
                      disabled={date === localDate()}
                      onClick={() => setDate(localDate())}
                    >
                      Hôm nay
                    </button>
                  </div>
                  <div className="diary-layout">
                    <div className="diary-main">
                      <section className="panel day-summary" aria-labelledby="day-summary-title">
                        <h2 id="day-summary-title">Dinh dưỡng trong ngày</h2>
                        <div className="summary-energy">
                          <p className="energy-value">
                            <strong>{number(total.kcal, 0)}</strong>
                            <span>
                              {calorieGoal ? ` / ${number(calorieGoal, 0)} kcal` : ' kcal'}
                            </span>
                          </p>
                          {calorieGoal ? (
                            <>
                              <progress
                                className="nutrition-progress"
                                aria-label="Năng lượng so với mục tiêu ngày"
                                aria-valuetext={`${number(total.kcal, 0)} trên ${number(calorieGoal, 0)} kcal`}
                                max={calorieGoal}
                                value={Math.min(total.kcal, calorieGoal)}
                              />
                              <div className="energy-context">
                                <span>
                                  {remaining >= 0 ? 'Còn lại' : 'Vượt mục tiêu'}{' '}
                                  <strong>{number(Math.abs(remaining), 0)} kcal</strong>
                                </span>
                                <span>{number(percent, 0)}% mục tiêu</span>
                              </div>
                            </>
                          ) : (
                            <button className="text-button" onClick={() => setPage('targets')}>
                              Đặt mục tiêu
                              <ArrowRight size={16} />
                            </button>
                          )}
                        </div>
                        <dl className="summary-macros">
                          {macros.map(({ key, label }) => {
                            const amount = total[key]
                            const goal = target?.nutrition[key]
                            return (
                              <div className={key} key={key}>
                                <dt>{label}</dt>
                                <dd>
                                  <strong>{number(amount)} g</strong>
                                  {goal !== undefined && <span> / {number(goal)} g</span>}
                                  {goal !== undefined && goal > 0 && (
                                    <progress
                                      className="nutrition-progress"
                                      aria-label={`${label} so với mục tiêu ngày`}
                                      aria-valuetext={`${number(amount)} trên ${number(goal)} g`}
                                      max={goal}
                                      value={Math.min(amount, goal)}
                                    />
                                  )}
                                </dd>
                              </div>
                            )
                          })}
                        </dl>
                      </section>
                      <section className="panel diary-list">
                        <div className="section-head">
                          <div>
                            <h2>
                              Món đã ăn{' '}
                              <span className="section-count">
                                {entries.length}
                                {sampleDay && ' món mẫu'}
                              </span>
                            </h2>
                          </div>
                        </div>
                        {entries.length ? (
                          <>
                            <div className="diary-column-labels" aria-hidden="true">
                              <span>Món / lượng ăn</span>
                              <span>Protein</span>
                              <span>Carbs</span>
                              <span>Fat</span>
                              <span>kcal</span>
                              <span />
                            </div>
                            <ul className="diary-rows" role="list">
                              {entries.map((entry) => {
                                const n = scaleNutrition(entry.snapshot, entry.quantity)
                                return (
                                  <li className="diary-row" key={entry.id}>
                                    <div className="diary-food">
                                      <FoodIcon
                                        food={entry.snapshot}
                                        photoFrom={
                                          entry.foodId === null
                                            ? undefined
                                            : foodById.get(entry.foodId ?? entry.snapshot.id)
                                        }
                                      />
                                      <div>
                                        <strong>{entry.snapshot.name}</strong>
                                        <p>
                                          {number(entry.quantity)} {unitLabel(entry.snapshot)}
                                          {!sampleDay &&
                                            entry.snapshot.source !== 'manual' &&
                                            (entry.snapshot.source === 'sample'
                                              ? ' · Mẫu'
                                              : ' · Ước tính mẫu')}
                                        </p>
                                      </div>
                                    </div>
                                    <span className="row-macro protein">
                                      <span className="visually-hidden">Protein </span>
                                      <small aria-hidden="true">P </small>
                                      {number(n.protein)}
                                      <em>g</em>
                                    </span>
                                    <span className="row-macro carbs">
                                      <span className="visually-hidden">Carbs </span>
                                      <small aria-hidden="true">C </small>
                                      {number(n.carbs)}
                                      <em>g</em>
                                    </span>
                                    <span className="row-macro fat">
                                      <span className="visually-hidden">Fat </span>
                                      <small aria-hidden="true">F </small>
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
                                  </li>
                                )
                              })}
                            </ul>
                          </>
                        ) : (
                          <Empty icon={<BookOpen size={24} />} title="Chưa có món trong ngày này" />
                        )}
                      </section>
                    </div>
                    <aside className="diary-aside">
                      <section className="panel quick-panel">
                        <div className="section-head">
                          <h2>Thêm từ thư viện</h2>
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
                        <button
                          className="library-link"
                          onClick={() => setPage(foods.length ? 'library' : 'create')}
                        >
                          {foods.length ? 'Mở thư viện' : 'Thêm món vào thư viện'}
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
                    <select
                      className="library-unit-filter"
                      aria-label="Lọc theo đơn vị"
                      value={filter}
                      onChange={(e) => setFilter(e.target.value)}
                    >
                      <option value="all">Mọi đơn vị</option>
                      <option value="g">Gram</option>
                      <option value="ml">Mililit</option>
                      <option value="serving">Khẩu phần</option>
                    </select>
                    <span className="library-count" role="status">
                      {libraryFiltered && `${filteredFoods.length} / `}
                      {foods.length} {sampleLibrary ? 'món mẫu' : 'món'}
                    </span>
                  </div>
                  <div className="food-grid">
                    {filteredFoods.map((food) => (
                      <article className="panel food-card" key={food.id}>
                        <header className="food-card-top">
                          <FoodIcon food={food} />
                          <div>
                            <h2>{food.name}</h2>
                            {!sampleLibrary && food.source !== 'manual' && (
                              <small>{food.source === 'sample' ? 'Món mẫu' : 'Ước tính mẫu'}</small>
                            )}
                          </div>
                        </header>
                        {cleanFoodDescription(food.description) && (
                          <p className="food-description">
                            {cleanFoodDescription(food.description)}
                          </p>
                        )}
                        {food.catalogOrigin && <CatalogEstimate origin={food.catalogOrigin} />}
                        <div className="food-calories">
                          <strong>{number(food.nutrition.kcal, 0)}</strong>
                          <span>kcal / {basisLabel(food)}</span>
                        </div>
                        <MacroValues nutrition={food.nutrition} compact />
                        <div className="food-card-actions">
                          <button className="text-button" onClick={() => setEntryAction({ food })}>
                            <Plus size={17} />
                            Ghi món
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
                              <Archive size={16} />
                            </button>
                          </div>
                        </div>
                      </article>
                    ))}
                  </div>
                  {!filteredFoods.length && (
                    <section className="panel">
                      <Empty
                        icon={<BookOpen size={24} />}
                        title={libraryFiltered ? 'Không có món phù hợp' : 'Thư viện trống'}
                        action={
                          libraryFiltered && (
                            <button
                              className="button secondary"
                              onClick={() => {
                                setSearch('')
                                setFilter('all')
                              }}
                            >
                              Xóa tìm kiếm và bộ lọc
                            </button>
                          )
                        }
                      >
                        {libraryFiltered
                          ? 'Thử tên khác hoặc đổi đơn vị.'
                          : 'Lưu món bạn thường ăn để ghi lại nhanh hơn.'}
                      </Empty>
                    </section>
                  )}
                  {!online && (
                    <div className="prototype-tools">
                      <span>
                        <Info size={15} />
                        Thay đổi trong demo chỉ lưu trên thiết bị này.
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
              {page === 'catalog' && (
                <CatalogPage
                  hasPrivateCatalog={online?.hasPrivateCatalog}
                  search={online?.searchCatalog ?? searchDemoCatalog}
                  onSelect={openCatalogAction}
                  onDirect={() => {
                    setSaveError('')
                    setEntryAction({ startDirect: true })
                  }}
                />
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
          {(entryAction || catalogAction?.destination === 'diary') && (
            <EntryDialog
              foods={state.foods}
              date={date}
              initialFood={entryAction?.food}
              catalogFood={catalogAction?.food}
              reviewCatalog={catalogAction?.needsReview ? reviewCatalog : undefined}
              startDirect={entryAction?.startDirect}
              entry={entryAction?.entry}
              onSave={
                catalogAction
                  ? (food, quantity, day) =>
                      saveCatalog({
                        destination: 'diary',
                        date: day,
                        quantity,
                        unit: food.basisUnit,
                      })
                  : saveEntry
              }
              onSaveDirect={(food, quantity, day, id) => saveEntry(food, quantity, day, id, true)}
              onSaveBatch={saveEntries}
              analyze={online?.analyzeFoodDraft}
              onClose={closeEntry}
              onCreate={() => {
                setEntryAction(null)
                setPage('create')
              }}
            />
          )}
          {catalogAction?.destination === 'library' && (
            <Modal title="Thêm vào thư viện" onClose={closeEntry}>
              <div className="entry-form">
                <div className="chosen-food">
                  <FoodIcon food={catalogAction.food} />
                  <div>
                    <strong>{catalogAction.food.name}</strong>
                    <p>{catalogAction.food.catalogOrigin.variant}</p>
                  </div>
                </div>
                <div className="entry-preview">
                  <span>Số liệu trên {basisLabel(catalogAction.food)}</span>
                  <div>
                    <strong>{number(catalogAction.food.nutrition.kcal, 2)}</strong>
                    <small>kcal</small>
                  </div>
                  <MacroValues nutrition={catalogAction.food.nutrition} digits={2} />
                </div>
                <CatalogEstimate origin={catalogAction.food.catalogOrigin} />
                <div className="form-actions">
                  <button type="button" className="button secondary" onClick={closeEntry}>
                    Hủy
                  </button>
                  {catalogAction.needsReview ? (
                    <button type="button" className="button primary" onClick={reviewCatalog}>
                      Tải và xem lại số liệu
                    </button>
                  ) : (
                    <button
                      type="button"
                      className="button primary"
                      onClick={() => saveCatalog({ destination: 'library' })}
                    >
                      Thêm món
                    </button>
                  )}
                </div>
              </div>
            </Modal>
          )}
          {editingFood && (
            <Modal
              title="Sửa món trong thư viện"
              subtitle="Các dòng nhật ký cũ giữ nguyên số liệu."
              onClose={() => setEditingFood(null)}
            >
              {editingFood.catalogOrigin && <CatalogEstimate origin={editingFood.catalogOrigin} />}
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
                    ? 'Dòng này sẽ bị xóa và tổng dinh dưỡng của ngày sẽ được cập nhật.'
                    : 'Ẩn món khỏi thư viện. Các dòng đã ghi trước đây vẫn được giữ.'}
              </p>
              <div className="form-actions">
                <button
                  className="button secondary"
                  data-initial-focus
                  onClick={() => setConfirm(null)}
                >
                  Hủy
                </button>
                <button className="button primary" onClick={runConfirm}>
                  {confirm === 'empty'
                    ? 'Bắt đầu trống'
                    : confirm === 'sample'
                      ? 'Tải lại mẫu'
                      : 'entryId' in confirm
                        ? 'Xóa dòng nhật ký'
                        : 'Ẩn món'}
                </button>
              </div>
            </Modal>
          )}
          {about && (
            <Modal
              title={online ? 'Tài khoản' : 'Bản demo DietDiary'}
              onClose={() => setAbout(false)}
              dismissOnBackdrop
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
                  {online
                    ? 'Tải lại dữ liệu để thấy thay đổi đã lưu từ thiết bị khác.'
                    : 'Dữ liệu demo lưu riêng trên thiết bị này. Đăng nhập Google để dùng nhật ký trên nhiều thiết bị.'}
                </p>
                {online && (
                  <div className="account-actions">
                    <button className="button secondary" onClick={refreshDiary}>
                      <RefreshCw size={17} /> Tải lại dữ liệu
                    </button>
                    <button className="button secondary" onClick={online.logout}>
                      <LogOut size={17} /> Đăng xuất
                    </button>
                  </div>
                )}
                <UpdatePanel />
              </div>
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

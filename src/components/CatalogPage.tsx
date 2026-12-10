import { useEffect, useRef, useState } from 'react'
import { BookOpen, CalendarPlus, ChevronLeft, ChevronRight, Search } from 'lucide-react'
import { basisLabel, number } from '../domain/format.ts'
import type {
  CatalogFood,
  CatalogScope,
  CatalogSearchPage,
  CatalogWrite,
  SearchCatalog,
} from '../domain/nutrition-catalog.ts'
import { catalogPageSize } from '../domain/nutrition-catalog.ts'
import { Empty, FoodIcon, MacroValues } from './common.tsx'
import CatalogEstimate from './CatalogEstimate.tsx'

type Criteria = { query: string; scope: CatalogScope }
type Request = { criteria: Criteria; page: number }
type Result = CatalogSearchPage & { request: Request }

function CatalogPagination({
  label,
  page,
  pageCount,
  onNavigate,
}: {
  label: string
  page: number
  pageCount: number
  onNavigate: (page: number) => void
}) {
  return (
    <nav className="catalog-pagination" aria-label={label}>
      <button
        type="button"
        className="button secondary"
        aria-label="Trang trước"
        aria-controls="catalog-results"
        aria-disabled={page === 1}
        onClick={() => page > 1 && onNavigate(page - 1)}
      >
        <ChevronLeft size={18} aria-hidden="true" />
      </button>
      <select
        aria-label="Chọn trang"
        aria-controls="catalog-results"
        value={page}
        onChange={(event) => onNavigate(Number(event.target.value))}
      >
        {Array.from({ length: pageCount }, (_, index) => (
          <option key={index + 1} value={index + 1}>
            Trang {number(index + 1, 0)} / {number(pageCount, 0)}
          </option>
        ))}
      </select>
      <button
        type="button"
        className="button secondary"
        aria-label="Trang sau"
        aria-controls="catalog-results"
        aria-disabled={page === pageCount}
        onClick={() => page < pageCount && onNavigate(page + 1)}
      >
        <ChevronRight size={18} aria-hidden="true" />
      </button>
    </nav>
  )
}

export default function CatalogPage({
  hasPrivateCatalog,
  search,
  onSelect,
  onDirect,
}: {
  hasPrivateCatalog?: () => Promise<boolean>
  search: SearchCatalog
  onSelect: (food: CatalogFood, destination: CatalogWrite['destination']) => void
  onDirect: () => void
}) {
  const [query, setQuery] = useState('')
  const [composing, setComposing] = useState(false)
  const [request, setRequest] = useState<Request>({
    criteria: { query: '', scope: 'shared' },
    page: 1,
  })
  const [result, setResult] = useState<Result>()
  const [failure, setFailure] = useState<{ request: Request; message: string }>()
  const [privateAccess, setPrivateAccess] = useState(false)
  const resultsHeader = useRef<HTMLDivElement>(null)
  const sharedPages = useRef(new Map<string, { expiresAt: number; data: CatalogSearchPage }>())
  const { criteria } = request
  const searchText = query.trim().replace(/\s+/g, ' ').normalize('NFC')

  useEffect(() => {
    if (composing || searchText === criteria.query) return
    const timer = window.setTimeout(() => {
      setRequest({ criteria: { query: searchText, scope: criteria.scope }, page: 1 })
    }, 200)
    return () => window.clearTimeout(timer)
  }, [composing, criteria, searchText])

  useEffect(() => {
    sharedPages.current.clear()
  }, [search])

  useEffect(() => {
    if (!hasPrivateCatalog) return
    let active = true
    void hasPrivateCatalog().then(
      (available) => {
        if (active) setPrivateAccess(available)
      },
      () => {
        if (active) setPrivateAccess(false)
      },
    )
    return () => {
      active = false
    }
  }, [hasPrivateCatalog])

  useEffect(() => {
    const controller = new AbortController()
    const { query, scope } = request.criteria
    const cache = sharedPages.current
    const key = JSON.stringify([query, request.page])
    const cached = scope === 'shared' ? cache.get(key) : undefined
    const hit = cached && cached.expiresAt > Date.now()
    const offset = (request.page - 1) * catalogPageSize
    const load = hit
      ? Promise.resolve(cached.data)
      : search(query, scope, offset, controller.signal)
    void load
      .then((page) => {
        if (controller.signal.aborted) return
        const last = Math.max(1, Math.ceil(page.total / catalogPageSize))
        if (request.page > last) {
          setRequest({ criteria: request.criteria, page: last })
          return
        }
        if (scope === 'shared' && !hit) {
          cache.delete(key)
          cache.set(key, { expiresAt: Date.now() + 30_000, data: page })
          if (cache.size > 12) {
            const oldest = cache.keys().next().value
            if (oldest !== undefined) cache.delete(oldest)
          }
        }
        setResult({ ...page, request })
      })
      .catch((error: unknown) => {
        if (!controller.signal.aborted)
          setFailure({
            request,
            message: error instanceof Error ? error.message : 'Chưa tải được kết quả tra cứu.',
          })
      })
    return () => {
      controller.abort()
    }
  }, [request, search])

  const current = result?.request.criteria === criteria ? result : undefined
  const error = failure?.request === request ? failure.message : undefined
  const changingPage = !!current && current.request !== request && !error
  const pageCount = Math.ceil((current?.total ?? 0) / catalogPageSize)
  const visiblePage = error && current ? current.request.page : request.page
  const emptyPrivateCatalog = criteria.scope === 'private' && !criteria.query

  function selectScope(scope: CatalogScope) {
    if (scope !== criteria.scope) setRequest({ criteria: { query: searchText, scope }, page: 1 })
  }

  function navigate(page: number) {
    if (page === visiblePage) return
    if (searchText !== criteria.query)
      setRequest({ criteria: { query: searchText, scope: criteria.scope }, page: 1 })
    else setRequest({ criteria, page })
  }

  const retry = (
    <div className="notice" role="alert">
      <p>{error}</p>
      <button type="button" className="text-button" onClick={() => setRequest({ ...request })}>
        Thử lại
      </button>
    </div>
  )

  return (
    <>
      <div className="page-heading">
        <div>
          <h1>Tra cứu dinh dưỡng</h1>
        </div>
      </div>
      {privateAccess && (
        <div className="tabs catalog-tabs" role="group" aria-label="Phạm vi tra cứu">
          <button
            type="button"
            className={criteria.scope === 'shared' ? 'active' : ''}
            aria-pressed={criteria.scope === 'shared'}
            onClick={() => selectScope('shared')}
          >
            Tra cứu chung
          </button>
          <button
            type="button"
            className={criteria.scope === 'private' ? 'active' : ''}
            aria-pressed={criteria.scope === 'private'}
            onClick={() => selectScope('private')}
          >
            Tra cứu riêng
          </button>
        </div>
      )}
      <form
        className="catalog-search"
        role="search"
        onSubmit={(event) => {
          event.preventDefault()
          if (composing) return
          if (searchText !== criteria.query)
            setRequest({ criteria: { query: searchText, scope: criteria.scope }, page: 1 })
          else if (error) setRequest({ ...request })
        }}
      >
        <label className="search-box">
          <Search size={18} aria-hidden="true" />
          <input
            type="search"
            aria-label="Tìm trong kho dinh dưỡng"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            onCompositionStart={() => setComposing(true)}
            onCompositionEnd={() => setComposing(false)}
            maxLength={100}
            placeholder="Tìm món, ví dụ ức gà"
          />
        </label>
        <button type="submit" className="button primary">
          Tìm
        </button>
      </form>
      {!current && error ? (
        retry
      ) : !current ? (
        <p className="field-help" role="status">
          Đang tải kết quả…
        </p>
      ) : !current.foods.length ? (
        <section className="panel">
          <Empty
            icon={<Search size={24} />}
            title={emptyPrivateCatalog ? 'Chưa có món tra cứu riêng' : 'Không tìm thấy món phù hợp'}
            action={
              <button className="button secondary" onClick={onDirect}>
                Nhập trực tiếp
              </button>
            }
          >
            {emptyPrivateCatalog
              ? 'Bạn có thể nhập số liệu đang có để ghi vào nhật ký.'
              : 'Thử tên nguyên liệu hoặc bớt một từ chỉ cách chế biến.'}
          </Empty>
        </section>
      ) : (
        <>
          <div className="catalog-result-header" ref={resultsHeader} tabIndex={-1}>
            <p className="catalog-count" role="status">
              {changingPage
                ? `Đang tải trang ${number(request.page, 0)}…`
                : criteria.query
                  ? `${number(current.total, 0)} kết quả${current.approximate ? ' gần đúng' : ''} cho “${criteria.query}”${pageCount > 1 ? `, trang ${number(visiblePage, 0)}` : ''}`
                  : `${number(current.total, 0)} món có sẵn${pageCount > 1 ? `, trang ${number(visiblePage, 0)}` : ''}`}
            </p>
            {pageCount > 1 && (
              <CatalogPagination
                label="Trang kết quả"
                page={visiblePage}
                pageCount={pageCount}
                onNavigate={navigate}
              />
            )}
          </div>
          {error && retry}
          <div className="food-grid" id="catalog-results" aria-busy={changingPage}>
            {!changingPage &&
              current.foods.map((food) => (
                <article className="panel food-card catalog-card" key={food.id}>
                  <header className="food-card-top">
                    <FoodIcon food={food} />
                    <div>
                      <h2>{food.name}</h2>
                      <small>{food.catalogOrigin.variant}</small>
                    </div>
                  </header>
                  <div className="food-calories">
                    <strong>{number(food.nutrition.kcal, 2)}</strong>
                    <span>kcal / {basisLabel(food)}</span>
                  </div>
                  <MacroValues nutrition={food.nutrition} digits={2} compact />
                  <CatalogEstimate origin={food.catalogOrigin} />
                  <div className="catalog-actions">
                    <button
                      type="button"
                      className="text-button"
                      onClick={() => onSelect(food, 'library')}
                    >
                      <BookOpen size={17} />
                      Thêm vào thư viện
                    </button>
                    <button
                      type="button"
                      className="button secondary"
                      onClick={() => onSelect(food, 'diary')}
                    >
                      <CalendarPlus size={17} />
                      Ghi vào ngày
                    </button>
                  </div>
                </article>
              ))}
          </div>
          {pageCount > 1 && !changingPage && (
            <CatalogPagination
              label="Trang kết quả cuối danh sách"
              page={visiblePage}
              pageCount={pageCount}
              onNavigate={(page) => {
                resultsHeader.current?.focus({ preventScroll: true })
                resultsHeader.current?.scrollIntoView({ block: 'start' })
                navigate(page)
              }}
            />
          )}
        </>
      )}
    </>
  )
}

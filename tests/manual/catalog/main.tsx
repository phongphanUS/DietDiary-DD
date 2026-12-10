import { createRoot } from 'react-dom/client'
import App, { type OnlineMode } from '../../../src/App.tsx'
import { searchDemoCatalog } from '../../../src/data/demo-catalog.ts'
import { CatalogChangedError } from '../../../src/domain/nutrition-catalog.ts'
import type { AppState } from '../../../src/domain/model.ts'
import { makeEntry } from '../../../src/domain/nutrition.ts'
import '../../../src/styles.css'
import '../../../src/ui.css'

const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))
const showPrivateCatalog = new URLSearchParams(location.search).get('private') === '1'
const checked = (await searchDemoCatalog('uc ga song', 'shared', 0)).foods[0]
const paginated = new URLSearchParams(location.search).get('catalogPages') === '1'
const baseFoods = (await searchDemoCatalog('', 'shared', 0)).foods
const qaFoods = paginated
  ? Array.from({ length: 53 }, (_, index) => {
      const food = baseFoods[index % baseFoods.length]
      return { ...food, id: `sample-${index}` }
    })
  : baseFoods
const changed = {
  ...checked,
  nutrition: { ...checked.nutrition, kcal: 121 },
  catalogOrigin: { ...checked.catalogOrigin, version: 2 },
}
let state: AppState = { version: 1, foods: [], targets: [], entries: [] }
let directFailed = false
let searchFailed = false
let draftId: string | undefined
const operations = new Set<string>()
const requireSameId = (id: string) => {
  if (draftId && draftId !== id) throw new Error('Draft ID changed')
  draftId = id
}
async function unavailable(): Promise<never> {
  throw new Error('Thao tác này nằm ngoài phạm vi kiểm thử Tra cứu.')
}
const online: OnlineMode = {
  initialState: state,
  account: { name: 'QA', email: '' },
  photos: { read: unavailable, upload: unavailable, remove: unavailable },
  addEntries: unavailable,
  analyzeFoodDraft: unavailable,
  refresh: () => location.reload(),
  logout: () => {},
  hasPrivateCatalog: async () => showPrivateCatalog,
  searchCatalog: async (query, scope, offset) => {
    await pause(query ? 1600 : 150)
    if (scope === 'private') return searchDemoCatalog(query, scope, offset)
    if (query === 'uc ga' && !searchFailed) {
      searchFailed = true
      throw new Error('QA search network error')
    }
    if (paginated && !query) {
      return {
        foods: qaFoods.slice(offset, offset + 24),
        total: qaFoods.length,
        approximate: false,
      }
    }
    if (paginated && query === 'chuoii') {
      return { ...(await searchDemoCatalog('chuoi', scope, offset)), approximate: true }
    }
    return searchDemoCatalog(query, scope, offset)
  },
  getCatalogFood: async () => changed,
  save: async (next) => {
    const entry = next.entries.at(-1)
    if (!entry) throw new Error('QA expected a new diary entry.')
    requireSameId(entry.id)
    await pause(700)
    if (!directFailed) {
      directFailed = true
      throw new Error('QA direct lost response')
    }
    state = next
    return state
  },
  saveCatalog: async (request) => {
    await pause(700)
    if (request.selection.version === 1) {
      operations.add(request.id)
      throw new CatalogChangedError()
    }
    if (!operations.has(request.id)) throw new Error('Operation ID changed')
    state =
      request.destination === 'library'
        ? { ...state, foods: [{ ...changed, id: request.id }] }
        : {
            ...state,
            entries: [
              { ...makeEntry(changed, request.quantity, request.date, request.id), foodId: null },
            ],
          }
    return state
  },
}
const mount = document.getElementById('qa')
if (!mount) throw new Error('Catalog QA is missing its mount element.')
createRoot(mount).render(<App online={online} />)

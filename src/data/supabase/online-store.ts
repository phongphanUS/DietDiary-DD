import type { AppState, DailyTarget, DiaryEntry, Food } from '../../domain/model.ts'
import { toAppState, type openRepository, type Versioned } from './repository.ts'
import type { LibraryEntryInput } from '../../domain/library-sentence.ts'
import type { CatalogWrite } from '../../domain/nutrition-catalog.ts'

export type Repository = Awaited<ReturnType<typeof openRepository>>
export type OnlineData = Awaited<ReturnType<Repository['load']>>

const equal = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b)
function changes<T extends { id: string }>(before: T[], next: T[]) {
  return {
    saved: next.filter(
      (value) =>
        !equal(
          value,
          before.find((old) => old.id === value.id),
        ),
    ),
    removed: before.filter((value) => !next.some((item) => item.id === value.id)),
  }
}
function replace<T extends { id: string }>(items: Versioned<T>[], row: Versioned<T>) {
  return [...items.filter((item) => item.value.id !== row.value.id), row]
}

// One UI action writes one row. Preserve server versions and returned snapshots;
// never replace a user's entire database with a stale in-browser JSON object.
export function createOnlineStore(repo: Repository, initial: OnlineData) {
  let data = initial
  let saving = false
  return {
    state: () => toAppState(data),
    hasPrivateCatalog: repo.hasPrivateCatalog,
    searchCatalog: repo.searchCatalog,
    getCatalogFood: repo.getCatalogFood,
    async saveCatalog(request: CatalogWrite): Promise<AppState> {
      if (saving) throw new Error('Một thay đổi đang được lưu. Vui lòng chờ.')
      saving = true
      try {
        const saved = await repo.saveCatalog(request)
        if (saved.food) data = { ...data, foods: replace(data.foods, saved.food) }
        if (saved.entry) data = { ...data, entries: replace(data.entries, saved.entry) }
        return toAppState(data)
      } finally {
        saving = false
      }
    },
    async addEntries(items: LibraryEntryInput[]): Promise<AppState> {
      if (saving) throw new Error('Một thay đổi đang được lưu. Vui lòng chờ.')
      saving = true
      try {
        let current = data
        if (
          items.some(
            (item) =>
              item.foodVersion !== undefined &&
              item.foodVersion >
                (data.foods.find((food) => food.value.id === item.foodId)?.version ?? 0),
          )
        )
          current = await repo.load()
        const request = items.map((item) => {
          const food = current.foods.find(
            (value) => value.value.id === item.foodId && !value.value.archived,
          )
          if (!food)
            throw new Error('Món không còn trong thư viện đang dùng. Tải lại trước khi ghi.')
          if (item.foodVersion !== undefined && item.foodVersion !== food.version)
            throw new Error(
              'Món đã thay đổi so với bản nháp hoặc thư viện trên thiết bị. Tải lại và xem lại trước khi ghi.',
            )
          return { ...item, foodVersion: item.foodVersion ?? food.version }
        })
        const rows = await repo.addEntries(request)
        let entries = current.entries
        for (const row of rows) entries = replace(entries, row)
        data = { ...current, entries }
        return toAppState(data)
      } finally {
        saving = false
      }
    },
    async save(next: AppState, before: AppState): Promise<AppState> {
      if (saving) throw new Error('Một thay đổi đang được lưu. Vui lòng chờ.')
      const foods = changes<Food>(before.foods, next.foods)
      const entries = changes<DiaryEntry>(before.entries, next.entries)
      const targets = changes<DailyTarget>(before.targets, next.targets)
      const count =
        foods.saved.length +
        foods.removed.length +
        entries.saved.length +
        entries.removed.length +
        targets.saved.length +
        targets.removed.length
      if (count === 0) return toAppState(data)
      if (count !== 1 || foods.removed.length || targets.removed.length) {
        throw new Error('Mỗi thao tác online chỉ thay đổi một bản ghi.')
      }
      saving = true
      try {
        if (foods.saved.length) {
          const food = foods.saved[0]
          const old = data.foods.find((x) => x.value.id === food.id)
          const row = await repo.saveFood(food, old?.version)
          data = { ...data, foods: replace(data.foods, row) }
        } else if (entries.saved.length) {
          const entry = entries.saved[0]
          const old = data.entries.find((x) => x.value.id === entry.id)
          const row = old
            ? await repo.editEntry(entry.id, entry.quantity, entry.date, old.version)
            : entry.foodId === null
              ? await repo.addDirectEntry(entry)
              : await repo.addEntry(
                  entry.id,
                  entry.foodId ?? entry.snapshot.id,
                  entry.quantity,
                  entry.date,
                )
          data = { ...data, entries: replace(data.entries, row) }
        } else if (entries.removed.length) {
          const id = entries.removed[0].id
          const old = data.entries.find((x) => x.value.id === id)
          if (!old) throw new Error('Không tìm được phiên bản dòng nhật ký.')
          await repo.deleteEntry(id, old.version)
          data = { ...data, entries: data.entries.filter((x) => x.value.id !== id) }
        } else if (targets.saved.length) {
          const target = targets.saved[0]
          const old = data.targets.find((x) => x.value.id === target.id)
          const row = await repo.saveTarget(target, old?.version)
          data = { ...data, targets: replace(data.targets, row) }
        }
        return toAppState(data)
      } finally {
        saving = false
      }
    },
  }
}

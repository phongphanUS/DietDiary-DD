import type { SupabaseClient } from '@supabase/supabase-js'
import type { AppState, DailyTarget, DiaryEntry, Food } from '../../domain/model.ts'
import {
  derivedKcal,
  validDate,
  validFood,
  validNutrition,
  validState,
} from '../../domain/nutrition.ts'
import { ownedPhotoPath } from '../../domain/photo.ts'
import type { LibraryEntryInput } from '../../domain/library-sentence.ts'
import {
  CatalogChangedError,
  catalogFoodFromRow,
  readCatalogOrigin,
  type CatalogScope,
  type CatalogSearchPage,
  type CatalogWrite,
} from '../../domain/nutrition-catalog.ts'

export type Versioned<T> = { value: T; version: number }
type Row = Record<string, unknown>
type Table = 'foods' | 'diary_entries' | 'nutrition_targets'
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export class ConflictError extends Error {
  constructor() {
    super('Bản ghi đã thay đổi trên thiết bị khác. Tải lại dữ liệu trước khi sửa tiếp.')
    this.name = 'ConflictError'
  }
}

export class GoogleAccountError extends Error {
  constructor() {
    super('Hãy đăng nhập bằng tài khoản Google để sử dụng DietDiary.')
    this.name = 'GoogleAccountError'
  }
}

function asRow(value: unknown): Row {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new Error('Dữ liệu từ database không hợp lệ.')
  }
  return value as Row
}
function rpcRow(value: unknown): Row {
  return asRow(Array.isArray(value) && value.length === 1 ? value[0] : value)
}
function text(row: Row, key: string): string {
  if (typeof row[key] !== 'string') throw new Error(`Database thiếu trường ${key}.`)
  return row[key]
}
function num(row: Row, key: string): number {
  const value = row[key]
  if ((typeof value !== 'number' && typeof value !== 'string') || value === '') {
    throw new Error(`Database thiếu trường ${key}.`)
  }
  const parsed = Number(value)
  if (!Number.isFinite(parsed)) throw new Error('Số liệu database không hợp lệ.')
  return parsed
}
function nutrition(row: Row) {
  const n = {
    kcal: num(row, 'kcal'),
    protein: num(row, 'protein_g'),
    carbs: num(row, 'carbs_g'),
    fat: num(row, 'fat_g'),
  }
  if (!validNutrition(n)) throw new Error('Dinh dưỡng database không hợp lệ.')
  return n
}
function versioned<T>(row: Row, value: T): Versioned<T> {
  const version = num(row, 'version')
  if (!Number.isSafeInteger(version) || version < 1)
    throw new Error('Phiên bản database không hợp lệ.')
  return { value, version }
}
function foodFrom(value: unknown): Versioned<Food> {
  const row = asRow(value)
  const origin = readCatalogOrigin(row.catalog_origin)
  const food = {
    id: text(row, 'id'),
    name: text(row, 'name'),
    basisQuantity: num(row, 'basis_quantity'),
    basisUnit: text(row, 'basis_unit'),
    servingLabel: text(row, 'serving_label'),
    nutrition: nutrition(row),
    description: text(row, 'description'),
    servings: row.servings ?? [],
    icon: text(row, 'icon'),
    source: text(row, 'source_kind'),
    archived: row.archived,
    photoPath: row.photo_path == null ? null : text(row, 'photo_path'),
    ...(origin ? { catalogOrigin: origin } : {}),
  }
  if (!validFood(food)) throw new Error('Món từ database không hợp lệ.')
  return versioned(row, food)
}
function entryFrom(value: unknown): Versioned<DiaryEntry> {
  const row = asRow(value)
  const entry = {
    id: text(row, 'id'),
    ...(row.food_id === undefined
      ? {}
      : { foodId: row.food_id === null ? null : text(row, 'food_id') }),
    date: text(row, 'diary_date'),
    quantity: num(row, 'quantity'),
    snapshot: row.snapshot,
    createdAt: text(row, 'created_at'),
  }
  if (!validState({ version: 1, foods: [], entries: [entry], targets: [] })) {
    throw new Error('Dòng nhật ký từ database không hợp lệ.')
  }
  return versioned(row, entry as DiaryEntry)
}
function targetFrom(value: unknown): Versioned<DailyTarget> {
  const row = asRow(value)
  const target = {
    id: text(row, 'id'),
    effectiveFrom: text(row, 'effective_from'),
    nutrition: nutrition(row),
    kcalMode: text(row, 'kcal_mode'),
  }
  if (!validState({ version: 1, foods: [], entries: [], targets: [target] })) {
    throw new Error('Mục tiêu từ database không hợp lệ.')
  }
  return versioned(row, target as DailyTarget)
}
function nutrients(n: Food['nutrition']) {
  return { kcal: n.kcal, protein_g: n.protein, carbs_g: n.carbs, fat_g: n.fat }
}
function checkId(id: string) {
  if (!uuid.test(id)) throw new Error('ID phải là UUID; dữ liệu mẫu không tự chuyển lên database.')
}
function checkVersion(version: number) {
  if (!Number.isSafeInteger(version) || version < 1)
    throw new Error('Thiếu phiên bản bản ghi đang sửa.')
}

// Bound to a verified user at construction. RLS remains the final authority.
// No UI state, localStorage fallback, sample seeding or cross-user cache here.
export async function openRepository(client: SupabaseClient) {
  const { data, error } = await client.auth.getUser()
  if (error || !data.user) throw new Error('Bạn cần đăng nhập Google trước.')
  const userId = data.user.id
  const access = await client.rpc('can_use_dietdiary')
  if (access.error)
    throw new Error('Không kiểm tra được quyền dùng app. Kiểm tra mạng hoặc schema.')
  if (access.data !== true) throw new GoogleAccountError()

  async function rows(table: Table): Promise<Row[]> {
    const result: Row[] = []
    // PostgREST's default page size must not silently truncate a long diary.
    for (let start = 0; ; start += 500) {
      const { data, error } = await client
        .from(table)
        .select('*')
        .eq('user_id', userId)
        .order('id')
        .range(start, start + 499)
      if (error) throw new Error('Không tải được database. Kiểm tra mạng và schema Supabase.')
      const page = (data ?? []).map(asRow)
      result.push(...page)
      if (page.length < 500) return result
    }
  }
  async function insert(table: Table, payload: Row, same: (row: Row) => boolean): Promise<Row> {
    const { data, error } = await client
      .from(table)
      .insert({ ...payload, user_id: userId })
      .select()
      .single()
    if (!error) return asRow(data)
    if (error.code === '23505') {
      // Retry the SAME UUID after a lost response: reuse matching stored row.
      const existing = await client
        .from(table)
        .select('*')
        .eq('user_id', userId)
        .eq('id', payload.id)
        .maybeSingle()
      if (!existing.error && existing.data && same(asRow(existing.data)))
        return asRow(existing.data)
      throw new ConflictError()
    }
    throw new Error('Chưa lưu được vào database. Dữ liệu chưa được xác nhận đã lưu.')
  }
  async function update(table: Table, id: string, expected: number, payload: Row): Promise<Row> {
    checkId(id)
    checkVersion(expected)
    const { data, error } = await client
      .from(table)
      .update(payload)
      .eq('user_id', userId)
      .eq('id', id)
      .eq('version', expected)
      .select()
      .maybeSingle()
    if (error) throw new Error('Chưa cập nhật được database. Giữ nội dung và thử lại.')
    if (!data) throw new ConflictError()
    return asRow(data)
  }

  return {
    userId,
    async hasPrivateCatalog() {
      const result = await client.rpc('has_private_nutrition_catalog')
      return !result.error && result.data === true
    },
    async searchCatalog(
      query: string,
      scope: CatalogScope,
      offset: number,
      signal?: AbortSignal,
    ): Promise<CatalogSearchPage> {
      const request = client.rpc('search_nutrition_catalog_page', {
        p_query: query.slice(0, 100),
        p_private: scope === 'private',
        p_offset: offset,
      })
      const { data, error } = await (signal ? request.abortSignal(signal) : request)
      if (
        error ||
        !Array.isArray(data?.items) ||
        !Number.isSafeInteger(data.total) ||
        data.total < data.items.length ||
        typeof data.approximate !== 'boolean'
      )
        throw new Error('Chưa tải được kết quả tra cứu. Hãy thử lại.')
      return {
        foods: data.items.map((row: unknown) => catalogFoodFromRow(asRow(row))),
        total: data.total,
        approximate: data.approximate,
      }
    },
    async getCatalogFood(id: string) {
      checkId(id)
      const result = await client.from('nutrition_catalog').select('*').eq('id', id).maybeSingle()
      if (result.error) throw new Error('Chưa tải được số liệu mới. Hãy thử lại.')
      return result.data ? catalogFoodFromRow(asRow(result.data)) : null
    },
    async saveCatalog(request: CatalogWrite) {
      checkId(request.id)
      checkId(request.selection.id)
      checkVersion(request.selection.version)
      const payload = {
        p_id: request.id,
        p_catalog_id: request.selection.id,
        p_version: request.selection.version,
      }
      const result = await (request.destination === 'library'
        ? client.rpc('clone_catalog_food', payload)
        : client.rpc('add_catalog_diary_entry', {
            ...payload,
            p_date: request.date,
            p_quantity: request.quantity,
            p_unit: request.unit,
          }))
      if (result.error?.code === 'P0002') throw new CatalogChangedError()
      if (result.error?.code === '40001') throw new ConflictError()
      if (result.error) throw new Error('Chưa xác nhận lưu món tra cứu. Hãy thử lại cùng nội dung.')
      return request.destination === 'library'
        ? { food: foodFrom(rpcRow(result.data)) }
        : { entry: entryFrom(rpcRow(result.data)) }
    },
    async load() {
      const [foods, entries, targets] = await Promise.all([
        rows('foods'),
        rows('diary_entries'),
        rows('nutrition_targets'),
      ])
      return {
        foods: foods.map(foodFrom),
        entries: entries.map(entryFrom),
        targets: targets.map(targetFrom),
      }
    },
    async saveFood(food: Food, expectedVersion?: number) {
      checkId(food.id)
      if (!validFood(food) || food.source === 'sample')
        throw new Error('Món thật cần số liệu hợp lệ, không dùng fixture.')
      if (
        food.photoDataUrl !== undefined ||
        (food.photoPath != null && !ownedPhotoPath(food.photoPath, userId, food.id))
      )
        throw new Error('Ảnh món phải thuộc đúng tài khoản và món hiện tại.')
      const payload = {
        name: food.name,
        basis_quantity: food.basisQuantity,
        basis_unit: food.basisUnit,
        serving_label: food.servingLabel,
        ...nutrients(food.nutrition),
        description: food.description,
        icon: food.icon,
        source_kind: food.source,
        archived: food.archived,
        photo_path: food.photoPath ?? null,
        // Omit absent servings for old consumers, so legacy edits cannot erase them.
        ...(food.servings === undefined ? {} : { servings: food.servings }),
      }
      const row =
        expectedVersion === undefined
          ? await insert('foods', { id: food.id, ...payload }, (existing) =>
              Object.entries(payload).every(([key, value]) =>
                key === 'servings'
                  ? JSON.stringify(
                      (existing[key] as Food['servings'])?.map(({ id, label, quantity }) => ({
                        id,
                        label,
                        quantity,
                      })),
                    ) === JSON.stringify(value)
                  : existing[key] === value,
              ),
            )
          : await update('foods', food.id, expectedVersion, payload)
      return foodFrom(row)
    },
    async addEntry(id: string, foodId: string, quantity: number, date: string) {
      checkId(id)
      checkId(foodId)
      if (!validDate(date) || !Number.isFinite(quantity) || quantity <= 0)
        throw new Error('Ngày hoặc lượng ăn không hợp lệ.')
      const payload = { id, food_id: foodId, quantity, diary_date: date }
      const row = await insert(
        'diary_entries',
        payload,
        (existing) =>
          existing.food_id === foodId &&
          num(existing, 'quantity') === quantity &&
          existing.diary_date === date,
      )
      return entryFrom(row)
    },
    async editEntry(id: string, quantity: number, date: string, expectedVersion: number) {
      if (!validDate(date) || !Number.isFinite(quantity) || quantity <= 0)
        throw new Error('Ngày hoặc lượng ăn không hợp lệ.')
      return entryFrom(
        await update('diary_entries', id, expectedVersion, { quantity, diary_date: date }),
      )
    },
    async addDirectEntry(entry: DiaryEntry) {
      checkId(entry.id)
      const food = entry.snapshot
      const result = await client.rpc('add_direct_diary_entry', {
        p_id: entry.id,
        p_date: entry.date,
        p_quantity: entry.quantity,
        p_unit: food.basisUnit,
        p_name: food.name,
        p_basis_quantity: food.basisQuantity,
        p_basis_unit: food.basisUnit,
        p_serving_label: food.servingLabel,
        p_nutrition: food.nutrition,
      })
      if (result.error?.code === '40001') throw new ConflictError()
      if (result.error)
        throw new Error('Chưa xác nhận lưu món. Giữ nội dung và thử lại cùng bản nháp.')
      return entryFrom(rpcRow(result.data))
    },
    async addEntries(items: Array<LibraryEntryInput & { foodVersion: number }>) {
      if (
        !items.length ||
        items.length > 30 ||
        new Set(items.map((item) => item.id)).size !== items.length
      )
        throw new Error('Chọn từ 1 đến 30 món, mỗi dòng có ID riêng.')
      for (const item of items) {
        checkId(item.id)
        checkId(item.foodId)
        checkVersion(item.foodVersion)
        if (
          !validDate(item.date) ||
          !Number.isFinite(item.quantity) ||
          item.quantity <= 0 ||
          item.quantity > 1000000
        )
          throw new Error('Ngày hoặc lượng ăn không hợp lệ.')
      }
      const result = await client.rpc('add_library_entries', {
        p_items: items.map((item) => ({
          id: item.id,
          food_id: item.foodId,
          quantity: item.quantity,
          diary_date: item.date,
          food_version: item.foodVersion,
        })),
      })
      if (result.error?.code === '40001') throw new ConflictError()
      if (result.error || !Array.isArray(result.data) || result.data.length !== items.length)
        throw new Error(
          'Chưa xác nhận lưu nhóm món. Bản nháp vẫn được giữ; thử lại cùng bản nháp để tránh trùng.',
        )
      return result.data.map(entryFrom)
    },
    async deleteEntry(id: string, expectedVersion: number) {
      checkId(id)
      checkVersion(expectedVersion)
      const { data, error } = await client
        .from('diary_entries')
        .delete()
        .eq('user_id', userId)
        .eq('id', id)
        .eq('version', expectedVersion)
        .select('id')
        .maybeSingle()
      if (error) throw new Error('Chưa xóa được dòng nhật ký.')
      if (!data) {
        const existing = await client
          .from('diary_entries')
          .select('id')
          .eq('user_id', userId)
          .eq('id', id)
          .maybeSingle()
        if (existing.error) throw new Error('Chưa kiểm tra được kết quả xóa.')
        if (existing.data) throw new ConflictError()
      }
    },
    async saveTarget(target: DailyTarget, expectedVersion?: number) {
      checkId(target.id)
      if (
        !validDate(target.effectiveFrom) ||
        !validNutrition(target.nutrition) ||
        !['derived', 'explicit'].includes(target.kcalMode)
      )
        throw new Error('Mục tiêu không hợp lệ.')
      const n = { ...target.nutrition }
      if (target.kcalMode === 'derived') n.kcal = derivedKcal(n)
      if (n.kcal <= 0) throw new Error('Calories mục tiêu phải lớn hơn 0.')
      const payload = {
        effective_from: target.effectiveFrom,
        ...nutrients(n),
        kcal_mode: target.kcalMode,
      }
      const row =
        expectedVersion === undefined
          ? await insert('nutrition_targets', { id: target.id, ...payload }, (existing) =>
              Object.entries(payload).every(([key, value]) => existing[key] === value),
            )
          : await update('nutrition_targets', target.id, expectedVersion, payload)
      return targetFrom(row)
    },
  }
}

export function toAppState(data: {
  foods: Versioned<Food>[]
  entries: Versioned<DiaryEntry>[]
  targets: Versioned<DailyTarget>[]
}): AppState {
  return {
    version: 1,
    foods: data.foods.map((x) => x.value),
    entries: data.entries.map((x) => x.value),
    targets: data.targets.map((x) => x.value),
  }
}

export function normalizeFoodName(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/[^a-z0-9.\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}
const cooked = new Set(['chin', 'chien', 'luoc', 'hap', 'nuong', 'xao'])
const cooking = new Set(['song', ...cooked, 'tuoi', 'kho'])
function words(value: string): string[] {
  return normalizeFoodName(value)
    .replace(/\b(?:phi le|file|fillet)\b/g, 'phile')
    .replace(/\bmau (\w+)\b/g, 'color:$1')
    .replace(/\b(?:khong|co|it) (?:da|duong|muoi|xuong)\b/g, (phrase) => phrase.replaceAll(' ', ''))
    .split(' ')
    .filter(Boolean)
}
function attribute(word: string) {
  return (
    cooking.has(word) ||
    word.startsWith('color:') ||
    /^(?:khong|co|it)(?:da|duong|muoi|xuong)$/.test(word)
  )
}
function distance(a: string, b: string): number {
  if (a === b) return 0
  if (Math.abs(a.length - b.length) > 2) return Math.max(a.length, b.length)
  let row = Array.from({ length: b.length + 1 }, (_, i) => i)
  for (let i = 1; i <= a.length; i++) {
    const next = [i]
    for (let j = 1; j <= b.length; j++)
      next.push(Math.min(next[j - 1] + 1, row[j] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)))
    if (Math.min(...next) > 2) return Math.max(a.length, b.length)
    row = next
  }
  return row[b.length]
}
export function foodPreparationProblem(request: string, source: string): string | undefined {
  const q = words(request),
    s = words(source)
  if (q.includes('song') && s.some((word) => cooked.has(word)) && !s.includes('song'))
    return 'Mô tả là món sống nhưng thư viện ghi chín. Chọn lại món hoặc sửa mô tả.'
  if (
    q.some((word) => cooked.has(word)) &&
    s.includes('song') &&
    !s.some((word) => cooked.has(word))
  )
    return 'Mô tả là món chín nhưng thư viện ghi sống. Chọn lại món hoặc sửa mô tả.'
  for (const state of q.filter((word) => cooking.has(word)))
    if (!(state === 'chin' ? s.some((word) => cooked.has(word)) : s.includes(state)))
      return 'Thư viện chưa xác nhận trạng thái/cách chế biến trong mô tả.'
  for (const word of q.filter((word) => attribute(word) && !cooking.has(word)))
    if (!s.includes(word)) return 'Thuộc tính món khác hoặc chưa được xác nhận trong thư viện.'
}
export function rankFoodNames<T extends { name: string; description: string; archived?: boolean }>(
  name: string,
  foods: T[],
) {
  const query = words(name)
  if (!query.length) return []
  return foods
    .filter((food) => !food.archived)
    .map((food) => {
      const source = words(food.name)
      const drumstick =
        [...query, ...source].every(
          (word) => !['vit', 'heo', 'lon', 'bo', 'cuu', 'ca'].includes(word),
        ) &&
        query.includes('dui') &&
        query.includes('toi') &&
        source.includes('dui') &&
        source.includes('toi')
      const core = (input: string[]) => [
        ...new Set(input.filter((word) => !attribute(word) && !(drumstick && word === 'ga'))),
      ]
      const q = core(query),
        s = core(source)
      const equivalent =
        q.length > 0 &&
        q.length === s.length &&
        q.every((word) => s.includes(word)) &&
        query
          .filter((word) => attribute(word) && !cooking.has(word))
          .every((word) => source.includes(word))
      const similarity = (a: string[], b: string[]) =>
        a.length
          ? a.reduce(
              (sum, word) =>
                sum +
                Math.max(
                  0,
                  ...b.map(
                    (other) => 1 - distance(word, other) / Math.max(word.length, other.length),
                  ),
                ),
              0,
            ) / a.length
          : 0
      const score = (similarity(q, s) + similarity(s, q)) / 2
      return {
        food,
        equivalent,
        score,
        reason: equivalent ? 'Tên phù hợp' : 'Tên gần; cần bạn chọn',
      }
    })
    .filter((match) => match.equivalent || match.score >= 0.65)
    .sort(
      (a, b) =>
        Number(b.equivalent) - Number(a.equivalent) ||
        b.score - a.score ||
        a.food.name.localeCompare(b.food.name),
    )
}
export function findLibraryFoodCandidates<
  T extends { name: string; description: string; archived: boolean },
>(name: string, foods: T[]): T[] {
  const matches = rankFoodNames(name, foods)
    .filter((match) => match.equivalent)
    .map((match) => match.food)
  const compatible = matches.filter(
    (food) => !foodPreparationProblem(name, food.name + ' ' + food.description),
  )
  return compatible.length ? compatible : matches
}

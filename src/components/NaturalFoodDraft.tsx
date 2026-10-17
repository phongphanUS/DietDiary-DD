import type { Food } from '../domain/model.ts'
import type { LibraryEntryInput } from '../domain/library-sentence.ts'
import type { AnalyzeFoodDraft } from '../../supabase/functions/_shared/food-draft.ts'
import AiFoodDraft from './AiFoodDraft.tsx'

export default function NaturalFoodDraft({
  foods,
  date,
  onSave,
  analyze,
  active = true,
}: {
  foods: Food[]
  date: string
  onSave: (items: LibraryEntryInput[]) => Promise<boolean>
  analyze?: AnalyzeFoodDraft
  active?: boolean
}) {
  if (!analyze)
    return (
      <p className="field-help">
        Đăng nhập Google để nhập món bằng câu. Trong demo, chọn món trực tiếp từ thư viện.
      </p>
    )
  return <AiFoodDraft foods={foods} date={date} onSave={onSave} analyze={analyze} active={active} />
}

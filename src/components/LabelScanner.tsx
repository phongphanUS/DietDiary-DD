import { useEffect, useRef, useState } from 'react'
import { Camera, ImagePlus, ScanLine, X } from 'lucide-react'
import { newId } from '../domain/id.ts'
import type { Food } from '../domain/model.ts'
import {
  LABEL_SOURCE,
  labelKcal,
  type LabelDraft,
  type ScanLabel,
} from '../../supabase/functions/_shared/nutrition-label.ts'
import { prepareLabelImage } from '../data/label-image.ts'
import { transferredPhoto } from '../data/transferred-photo.ts'
import FoodEditor from './FoodEditor.tsx'
import type { PhotoChange } from './PhotoPicker.tsx'

export default function LabelScanner({
  scan,
  onSave,
  onCancel,
}: {
  scan?: ScanLabel
  onSave: (food: Food, photo?: PhotoChange) => Promise<boolean> | void
  onCancel: () => void
}) {
  const [image, setImage] = useState<{ file: File; dataUrl: string }>()
  const [draft, setDraft] = useState<LabelDraft>()
  const [error, setError] = useState('')
  const [busy, setBusy] = useState<'image' | 'scan' | null>(null)
  const [revision, setRevision] = useState(0)
  const camera = useRef<HTMLInputElement>(null),
    library = useRef<HTMLInputElement>(null)
  const generation = useRef(0),
    abort = useRef<AbortController | null>(null),
    lock = useRef(false)
  useEffect(
    () => () => {
      generation.current++
      abort.current?.abort()
    },
    [],
  )
  async function choose(file?: File) {
    if (!file || lock.current) return
    lock.current = true
    const current = ++generation.current
    setBusy('image')
    setError('')
    try {
      const next = await prepareLabelImage(file)
      if (current !== generation.current) return
      setImage(next)
      setDraft(undefined)
      setRevision((value) => value + 1)
    } catch (reason) {
      if (current === generation.current)
        setError(reason instanceof Error ? reason.message : 'Không đọc được ảnh.')
    } finally {
      if (current === generation.current) {
        lock.current = false
        setBusy(null)
      }
    }
  }
  async function analyze() {
    if (!scan || !image || lock.current) return
    lock.current = true
    const current = ++generation.current
    const controller = new AbortController()
    abort.current = controller
    setBusy('scan')
    setError('')
    try {
      const result = await scan({ requestId: newId(), image: image.dataUrl }, controller.signal)
      if (current !== generation.current) return
      setDraft(result)
      setRevision((value) => value + 1)
    } catch (reason) {
      if (current === generation.current)
        setError(reason instanceof Error ? reason.message : 'Chưa đọc được nhãn.')
    } finally {
      if (current === generation.current) {
        lock.current = false
        setBusy(null)
      }
    }
  }
  function cancelRequest() {
    generation.current++
    abort.current?.abort()
    lock.current = false
    setBusy(null)
    setError('Đã ngừng chờ. Lượt đã gửi có thể vẫn được tính vào hạn mức; không tự gửi lại.')
  }
  return (
    <div className="label-scanner">
      <p className="field-help">
        Chụp rõ toàn bộ bảng dinh dưỡng và lượng cơ sở. Ảnh chỉ gửi tới OpenAI khi bạn bấm Đọc nhãn;
        DietDiary không lưu ảnh nhãn.
      </p>
      {!scan && <p className="notice">Đăng nhập để đọc nhãn bằng Luna. Bản demo không gọi API.</p>}
      <div
        className="label-upload"
        tabIndex={0}
        aria-label="Ảnh nhãn dinh dưỡng; có thể dán hoặc kéo thả ảnh"
        onPaste={(event) => {
          const file = transferredPhoto(event.clipboardData)
          if (file) {
            event.preventDefault()
            void choose(file)
          }
        }}
        onDragOver={(event) => {
          event.preventDefault()
          event.dataTransfer.dropEffect = busy ? 'none' : 'copy'
        }}
        onDrop={(event) => {
          event.preventDefault()
          const file = transferredPhoto(event.dataTransfer)
          if (file) void choose(file)
          else setError('Kéo một file ảnh JPG, PNG hoặc WebP vào đây.')
        }}
      >
        <div className="label-actions">
          <button
            type="button"
            className="button secondary"
            disabled={!!busy}
            onClick={() => camera.current?.click()}
          >
            <Camera size={20} />
            Chụp nhãn
          </button>
          <button
            type="button"
            className="button secondary"
            disabled={!!busy}
            onClick={() => library.current?.click()}
          >
            <ImagePlus size={20} />
            Chọn ảnh
          </button>
        </div>
        <input
          ref={camera}
          className="visually-hidden"
          type="file"
          accept="image/*"
          capture="environment"
          aria-label="Chụp ảnh nhãn"
          disabled={!!busy}
          onChange={(event) => {
            void choose(event.target.files?.[0])
            event.target.value = ''
          }}
        />
        <input
          ref={library}
          className="visually-hidden"
          type="file"
          accept="image/jpeg,image/png,image/webp"
          aria-label="Chọn ảnh nhãn"
          disabled={!!busy}
          onChange={(event) => {
            void choose(event.target.files?.[0])
            event.target.value = ''
          }}
        />
        <p className="field-help">
          JPG, PNG, WebP · tối đa 8 MB. Có thể kéo thả hoặc dán ảnh vào vùng này.
        </p>
        {image && (
          <img
            className="label-preview"
            src={image.dataUrl}
            alt="Ảnh nhãn đang dùng để đọc dinh dưỡng"
          />
        )}
      </div>
      <p className="field-help">
        20 lượt/ngày · 600 lượt/tháng cho toàn app, đặt lại lúc 00:00 giờ Việt Nam. Lượt đã gửi vẫn
        tính khi có lỗi.
      </p>
      <div className="label-actions">
        <button
          type="button"
          className="button primary"
          disabled={!scan || !image || !!busy}
          onClick={() => void analyze()}
        >
          <ScanLine size={19} />
          {busy === 'scan' ? 'Đang đọc nhãn…' : draft ? 'Đọc lại nhãn' : 'Đọc nhãn'}
        </button>
        {busy === 'scan' && (
          <button type="button" className="button secondary" onClick={cancelRequest}>
            <X size={18} />
            Ngừng chờ
          </button>
        )}
      </div>
      {busy && (
        <p role="status">{busy === 'image' ? 'Đang mở ảnh…' : 'Đang đọc số liệu trên nhãn…'}</p>
      )}
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
      {draft && (
        <section className="label-review" aria-label="Kiểm tra số liệu nhãn">
          <h2>Kiểm tra trước khi lưu</h2>
          {draft.issues.length > 0 && (
            <div className="notice" role="status">
              <ul>
                {draft.issues.map((issue, index) => (
                  <li key={index}>{issue}</li>
                ))}
              </ul>
            </div>
          )}
          <p className="field-help">
            Kiểm tra đúng cột và lượng cơ sở. Trường chưa đọc được được để trống; bổ sung trước khi
            lưu.
          </p>
          {draft.kcal === null && draft.energyKj !== null && (
            <p className="field-help">
              Nhãn chỉ có {draft.energyKj} kJ; app đổi sang kcal bằng kJ ÷ 4,184.
            </p>
          )}
          <fieldset className="label-review-fields" disabled={!!busy}>
            <FoodEditor
              key={revision}
              prefill={{
                name: draft.name ?? '',
                basisQuantity: draft.basisQuantity,
                basisUnit: draft.basisUnit,
                servingLabel: draft.servingLabel ?? '',
                nutrition: {
                  kcal: labelKcal(draft),
                  protein: draft.proteinG,
                  carbs: draft.carbsG,
                  fat: draft.fatG,
                },
                description: `${LABEL_SOURCE}. Trích xuất bằng AI từ ảnh nhãn do người dùng cung cấp; số liệu được xem và xác nhận trước khi lưu.${draft.kcal === null && draft.energyKj !== null ? ` Nhãn ghi ${draft.energyKj} kJ, đổi sang kcal bằng kJ ÷ 4,184.` : ''}`,
              }}
              onSave={onSave}
              onCancel={onCancel}
            />
          </fieldset>
        </section>
      )}
    </div>
  )
}

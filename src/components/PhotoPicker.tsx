import { useCallback, useEffect, useId, useRef, useState } from 'react'
import { ImagePlus, Trash2 } from 'lucide-react'
import type { Food } from '../domain/model.ts'
import { newId } from '../domain/id.ts'
import { preparePhoto } from '../data/image-file.ts'
import { transferredPhoto } from '../data/transferred-photo.ts'
import { FoodIcon } from './common.tsx'

export type PhotoChange = { file: File; imageId: string } | { remove: true }
function FilePreview({ file }: { file: File }) {
  const image = useRef<HTMLImageElement>(null)
  useEffect(() => {
    const url = URL.createObjectURL(file)
    if (image.current) image.current.src = url
    return () => URL.revokeObjectURL(url)
  }, [file])
  return <img ref={image} alt="" width={144} height={144} />
}
export default function PhotoPicker({
  food,
  change,
  onChange,
  onBusy,
}: {
  food?: Food
  change?: PhotoChange
  onChange: (change?: PhotoChange) => void
  onBusy: (busy: boolean) => void
}) {
  const id = useId()
  const input = useRef<HTMLInputElement>(null)
  const region = useRef<HTMLElement>(null)
  const request = useRef(0)
  const processing = useRef(false)
  const dragDepth = useRef(0)
  const [dragging, setDragging] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const file = change && 'file' in change ? change.file : undefined
  useEffect(
    () => () => {
      request.current += 1
    },
    [],
  )
  const hasPhoto = !!file || (!change && !!(food?.photoPath || food?.photoDataUrl))
  const choose = useCallback(
    async (selected?: File) => {
      if (!selected || processing.current || region.current?.closest('fieldset')?.disabled) return
      processing.current = true
      const current = ++request.current
      setBusy(true)
      onBusy(true)
      setError('')
      try {
        const processed = await preparePhoto(selected)
        if (current === request.current) onChange({ file: processed, imageId: newId() })
      } catch (error) {
        if (current === request.current)
          setError(error instanceof Error ? error.message : 'Không đọc được ảnh.')
      } finally {
        processing.current = false
        if (current === request.current) {
          setBusy(false)
          onBusy(false)
        }
      }
    },
    [onBusy, onChange],
  )
  useEffect(() => {
    const form = region.current?.closest('form')
    if (!form) return
    function paste(event: ClipboardEvent) {
      if (event.defaultPrevented || !event.clipboardData) return
      const selected = transferredPhoto(event.clipboardData)
      if (!selected) return // Leave ordinary text paste in name/description fields untouched.
      event.preventDefault()
      void choose(selected)
    }
    form.addEventListener('paste', paste)
    return () => form.removeEventListener('paste', paste)
  }, [choose])
  return (
    <section
      ref={region}
      className={`photo-picker photo-dropzone${dragging ? ' dragging' : ''}`}
      tabIndex={0}
      aria-labelledby={`${id}-label`}
      aria-describedby={`${id}-help`}
      aria-busy={busy}
      onDragEnter={(event) => {
        event.preventDefault()
        if (processing.current || region.current?.closest('fieldset')?.disabled) return
        dragDepth.current += 1
        setDragging(true)
      }}
      onDragOver={(event) => {
        event.preventDefault()
        event.dataTransfer.dropEffect =
          busy || region.current?.closest('fieldset')?.disabled ? 'none' : 'copy'
      }}
      onDragLeave={(event) => {
        event.preventDefault()
        dragDepth.current = Math.max(0, dragDepth.current - 1)
        if (dragDepth.current === 0) setDragging(false)
      }}
      onDrop={(event) => {
        event.preventDefault()
        dragDepth.current = 0
        setDragging(false)
        if (processing.current || region.current?.closest('fieldset')?.disabled) return
        const selected = transferredPhoto(event.dataTransfer)
        if (!selected) {
          setError(
            'Kéo một file ảnh JPG, PNG hoặc WebP vào đây. Nếu ảnh từ trang web, hãy copy ảnh rồi dán bằng Ctrl+V.',
          )
          return
        }
        void choose(selected)
      }}
    >
      <div className="photo-preview" aria-hidden="true">
        {file ? (
          <FilePreview file={file} />
        ) : food && !change ? (
          <FoodIcon food={food} />
        ) : (
          <ImagePlus size={28} />
        )}
      </div>
      <div className="photo-picker-controls">
        <strong id={`${id}-label`}>
          Ảnh đại diện <small>(tùy chọn)</small>
        </strong>
        <p id={`${id}-help`} className="field-help">
          Kéo ảnh vào đây hoặc copy ảnh rồi dán bằng Ctrl+V (⌘V trên Mac) trong form. JPG, PNG hoặc
          WebP, tối đa 15 MB.
        </p>
        <input
          ref={input}
          id={id}
          className="visually-hidden"
          aria-label="Chọn ảnh đại diện món"
          tabIndex={-1}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          disabled={busy}
          onChange={(e) => {
            void choose(e.target.files?.[0])
            e.target.value = ''
          }}
        />
        <div className="photo-actions">
          <button
            type="button"
            className="button secondary"
            disabled={busy}
            onClick={() => input.current?.click()}
          >
            <ImagePlus size={17} aria-hidden="true" />
            {hasPhoto ? 'Đổi ảnh' : 'Chọn ảnh'}
          </button>
          {hasPhoto && (
            <button
              type="button"
              className="button secondary"
              disabled={busy}
              onClick={() => {
                onChange({ remove: true })
                setError('')
              }}
            >
              <Trash2 size={17} aria-hidden="true" />
              Gỡ ảnh
            </button>
          )}
        </div>
        {busy && (
          <p role="status" className="field-help">
            Đang xử lý ảnh…
          </p>
        )}
        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
      </div>
    </section>
  )
}

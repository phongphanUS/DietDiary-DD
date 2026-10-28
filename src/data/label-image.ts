import {
  LABEL_MAX_IMAGE_BYTES,
  labelInputBound,
} from '../../supabase/functions/_shared/nutrition-label.ts'

// OCR preserves source pixels; do not reuse the 768px food thumbnail compressor.
export async function prepareLabelImage(file: File): Promise<{ file: File; dataUrl: string }> {
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type))
    throw new Error('Chọn ảnh JPG, PNG hoặc WebP; đổi HEIC sang JPG trước.')
  if (!file.size || file.size > LABEL_MAX_IMAGE_BYTES)
    throw new Error('Ảnh nhãn tối đa 8 MB. Cắt riêng vùng nhãn nếu ảnh quá lớn.')
  const url = URL.createObjectURL(file)
  try {
    const image = new Image()
    image.src = url
    try {
      await image.decode()
    } catch {
      throw new Error('Không mở được ảnh. Hãy chọn ảnh khác.')
    }
    labelInputBound(image.naturalWidth, image.naturalHeight)
    const dataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader()
      reader.onload = () =>
        typeof reader.result === 'string'
          ? resolve(reader.result)
          : reject(new Error('Không đọc được ảnh.'))
      reader.onerror = () => reject(new Error('Không đọc được ảnh.'))
      reader.readAsDataURL(file)
    })
    return { file, dataUrl }
  } finally {
    URL.revokeObjectURL(url)
  }
}

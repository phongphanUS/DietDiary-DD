import {
  MAX_INPUT_PHOTO_BYTES,
  MAX_PHOTO_BYTES,
  photoDimensions,
  validatePhotoUpload,
} from '../domain/photo.ts'

export async function preparePhoto(file: File): Promise<File> {
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type))
    throw new Error('Chọn ảnh JPG, PNG hoặc WebP. Với HEIC, hãy đổi sang JPG trước.')
  if (file.size <= 0 || file.size > MAX_INPUT_PHOTO_BYTES)
    throw new Error('Chọn ảnh có dung lượng tối đa 15 MB.')
  const source = URL.createObjectURL(file)
  try {
    const image = new Image()
    image.src = source
    try {
      await image.decode()
    } catch {
      throw new Error('Không đọc được ảnh. Chọn một ảnh JPG, PNG hoặc WebP khác.')
    }
    const dimensions = photoDimensions(image.naturalWidth, image.naturalHeight)
    const canvas = document.createElement('canvas')
    canvas.width = dimensions.width
    canvas.height = dimensions.height
    const ctx = canvas.getContext('2d')
    if (!ctx) throw new Error('Trình duyệt không hỗ trợ xử lý ảnh.')
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(0, 0, canvas.width, canvas.height)
    ctx.drawImage(image, 0, 0, canvas.width, canvas.height)
    for (const quality of [0.85, 0.7, 0.55]) {
      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob(resolve, 'image/jpeg', quality),
      )
      if (blob && blob.size <= MAX_PHOTO_BYTES) {
        validatePhotoUpload(blob)
        return new File([blob], 'food.jpg', { type: 'image/jpeg' })
      }
    }
    throw new Error('Ảnh sau thu nhỏ vẫn quá lớn. Chọn ảnh đơn giản hoặc nhỏ hơn.')
  } finally {
    URL.revokeObjectURL(source)
  }
}

export function photoDataUrl(file: Blob): Promise<string> {
  validatePhotoUpload(file)
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () =>
      typeof reader.result === 'string'
        ? resolve(reader.result)
        : reject(new Error('Không đọc được ảnh.'))
    reader.onerror = () => reject(new Error('Không đọc được ảnh.'))
    reader.readAsDataURL(file)
  })
}

export const PHOTO_BUCKET = 'food-images'
export const MAX_PHOTO_BYTES = 512 * 1024
export const MAX_INPUT_PHOTO_BYTES = 15 * 1024 * 1024
export const MAX_PHOTO_EDGE = 768
const uuid = '[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}'
const pathPattern = new RegExp(`^${uuid}/${uuid}/${uuid}\\.jpg$`)
export function validPhotoPath(value: unknown): value is string {
  return typeof value === 'string' && pathPattern.test(value)
}
export function photoPath(userId: string, foodId: string, imageId: string): string {
  const path = `${userId}/${foodId}/${imageId}.jpg`
  if (!validPhotoPath(path)) throw new Error('Đường dẫn ảnh không hợp lệ.')
  return path
}
export function ownedPhotoPath(path: string, userId: string, foodId?: string): boolean {
  return (
    validPhotoPath(path) &&
    path.split('/')[0] === userId &&
    (foodId === undefined || path.split('/')[1] === foodId)
  )
}
export function validDemoPhoto(value: unknown): value is string {
  return (
    typeof value === 'string' &&
    value.length <= Math.ceil(MAX_PHOTO_BYTES / 3) * 4 + 23 &&
    /^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/.test(value)
  )
}
export function validatePhotoUpload(blob: Pick<Blob, 'size' | 'type'>) {
  if (blob.type !== 'image/jpeg' || blob.size <= 0 || blob.size > MAX_PHOTO_BYTES)
    throw new Error('Ảnh upload phải là JPEG, tối đa 512 KB.')
}
export function photoDimensions(width: number, height: number) {
  if (
    !Number.isFinite(width) ||
    !Number.isFinite(height) ||
    width <= 0 ||
    height <= 0 ||
    width * height > 40000000
  )
    throw new Error('Ảnh không hợp lệ hoặc quá lớn. Chọn ảnh dưới 40 megapixel.')
  const scale = Math.min(1, MAX_PHOTO_EDGE / Math.max(width, height))
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
  }
}

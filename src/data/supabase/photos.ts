import type { SupabaseClient } from '@supabase/supabase-js'
import { ownedPhotoPath, photoPath, PHOTO_BUCKET, validatePhotoUpload } from '../../domain/photo.ts'

export function createPhotoStorage(client: SupabaseClient, userId: string) {
  const bucket = client.storage.from(PHOTO_BUCKET)
  const downloads = new Map<string, Promise<Blob>>()
  function check(path: string) {
    if (!ownedPhotoPath(path, userId)) throw new Error('Ảnh không thuộc tài khoản hiện tại.')
  }
  return {
    async read(path: string): Promise<Blob> {
      check(path)
      let pending = downloads.get(path)
      if (!pending) {
        pending = (async () => {
          const { data, error } = await bucket.download(path)
          if (error || !data) throw new Error('Không tải được ảnh.')
          return data
        })().catch((error) => {
          downloads.delete(path)
          throw error
        })
        downloads.set(path, pending)
      }
      return pending
    },
    async upload(foodId: string, imageId: string, file: File): Promise<string> {
      validatePhotoUpload(file)
      const path = photoPath(userId, foodId, imageId)
      const { error } = await bucket.upload(path, file, {
        contentType: 'image/jpeg',
        upsert: false,
        cacheControl: '3600',
      })
      if (error) {
        // A lost upload response or retry reuses the same immutable image ID.
        const existing = await bucket.download(path)
        if (existing.data && !existing.error && existing.data.size === file.size) {
          const [a, b] = await Promise.all([existing.data.arrayBuffer(), file.arrayBuffer()])
          const bytes = new Uint8Array(b)
          if (new Uint8Array(a).every((byte, i) => byte === bytes[i])) return path
        }
        throw new Error(
          'Chưa upload được ảnh. Nội dung món vẫn được giữ; thử lại hoặc gỡ ảnh để lưu món trước.',
        )
      }
      return path
    },
    async remove(path: string) {
      check(path)
      const { error } = await bucket.remove([path])
      if (error) throw new Error('Ảnh cũ chưa được dọn khỏi Storage.')
      downloads.delete(path)
    },
  }
}
export type PhotoStorage = ReturnType<typeof createPhotoStorage>

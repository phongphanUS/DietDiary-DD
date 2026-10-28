import { LABEL_MAX_IMAGE_BYTES, labelInputBound } from './nutrition-label.ts'

export function inspectLabelDataUrl(value: unknown): { url: string; inputBound: number } {
  if (typeof value !== 'string') throw new Error('Thiếu ảnh nhãn.')
  const match = /^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/]+={0,2})$/.exec(value)
  if (!match || match[2].length % 4 || match[2].length > Math.ceil(LABEL_MAX_IMAGE_BYTES / 3) * 4)
    throw new Error('Chọn file ảnh JPG, PNG hoặc WebP tối đa 8 MB.')
  let raw: string
  try {
    raw = atob(match[2])
  } catch {
    throw new Error('Ảnh nhãn không hợp lệ.')
  }
  if (raw.length > LABEL_MAX_IMAGE_BYTES || raw.length < 24)
    throw new Error('Ảnh nhãn không hợp lệ.')
  const bytes = Uint8Array.from(raw, (char) => char.charCodeAt(0))
  const view = new DataView(bytes.buffer)
  let width = 0,
    height = 0
  const text = (start: number, length: number) =>
    String.fromCharCode(...bytes.subarray(start, start + length))
  if (
    match[1] === 'png' &&
    text(1, 3) === 'PNG' &&
    view.getUint32(0) === 0x89504e47 &&
    text(12, 4) === 'IHDR' &&
    view.getUint32(8) === 13
  ) {
    width = view.getUint32(16)
    height = view.getUint32(20)
  } else if (match[1] === 'jpeg' && bytes[0] === 255 && bytes[1] === 216) {
    let offset = 2
    while (offset + 8 < bytes.length) {
      if (bytes[offset++] !== 255) break
      while (bytes[offset] === 255) offset++
      const marker = bytes[offset++]
      if (marker === 0xda || marker === 0xd9) break
      if (marker === 1 || (marker >= 0xd0 && marker <= 0xd7)) continue
      if (offset + 2 > bytes.length) break
      const length = view.getUint16(offset)
      if (length < 2 || offset + length > bytes.length) break
      if ([0xc0, 0xc1, 0xc2].includes(marker) && length >= 8) {
        height = view.getUint16(offset + 3)
        width = view.getUint16(offset + 5)
        break
      }
      offset += length
    }
  } else if (
    match[1] === 'webp' &&
    text(0, 4) === 'RIFF' &&
    text(8, 4) === 'WEBP' &&
    bytes.length >= 30
  ) {
    if (text(12, 4) === 'VP8X' && !(bytes[20] & 2)) {
      width = 1 + bytes[24] + (bytes[25] << 8) + (bytes[26] << 16)
      height = 1 + bytes[27] + (bytes[28] << 8) + (bytes[29] << 16)
    } else if (text(12, 4) === 'VP8 ' && text(23, 3) === '\x9d\x01\x2a') {
      width = view.getUint16(26, true) & 0x3fff
      height = view.getUint16(28, true) & 0x3fff
    } else if (text(12, 4) === 'VP8L' && bytes[20] === 0x2f) {
      width = 1 + bytes[21] + ((bytes[22] & 0x3f) << 8)
      height = 1 + (bytes[22] >> 6) + (bytes[23] << 2) + ((bytes[24] & 0x0f) << 10)
    }
  }
  if (!width || !height)
    throw new Error('Không đọc được kích thước ảnh. Dùng ảnh JPG, PNG hoặc WebP tĩnh khác.')
  return { url: value, inputBound: labelInputBound(width, height) }
}

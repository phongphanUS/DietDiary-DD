// Read only image files supplied by a user paste/drop event, never clipboard text/URLs.
export function transferredPhoto(data: Pick<DataTransfer, 'items' | 'files'>): File | undefined {
  for (const item of Array.from(data.items)) {
    if (item.kind === 'file' && item.type.startsWith('image/')) {
      const file = item.getAsFile()
      if (file) return file
    }
  }
  return Array.from(data.files).find((file) => file.type.startsWith('image/'))
}

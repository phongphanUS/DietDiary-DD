import assert from 'node:assert/strict'
import test from 'node:test'
import { transferredPhoto } from '../src/data/transferred-photo.ts'

function transfer(
  items: Array<{ kind: string; type: string; getAsFile: () => File | null }>,
  files: File[] = [],
) {
  return { items, files } as unknown as Pick<DataTransfer, 'items' | 'files'>
}
test('paste extracts image even when clipboard also contains HTML/text', () => {
  const image = new File(['image'], 'clipboard.png', { type: 'image/png' })
  const data = transfer([
    { kind: 'string', type: 'text/html', getAsFile: () => null },
    { kind: 'file', type: 'image/png', getAsFile: () => image },
  ])
  assert.equal(transferredPhoto(data), image)
  assert.equal(
    transferredPhoto(transfer([{ kind: 'string', type: 'text/plain', getAsFile: () => null }])),
    undefined,
  )
})
test('drop falls back to file list and uses one image without fetching URL text', () => {
  const image = new File(['image'], 'photo.jpg', { type: 'image/jpeg' })
  const text = new File(['text'], 'notes.txt', { type: 'text/plain' })
  assert.equal(transferredPhoto(transfer([], [text, image])), image)
  assert.equal(
    transferredPhoto(
      transfer([{ kind: 'file', type: 'image/jpeg', getAsFile: () => null }], [image]),
    ),
    image,
  )
  assert.equal(transferredPhoto(transfer([], [text])), undefined)
})

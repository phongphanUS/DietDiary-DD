import assert from 'node:assert/strict'
import test from 'node:test'
import type { SupabaseClient } from '@supabase/supabase-js'
import { newId } from '../src/domain/id.ts'
import {
  MAX_PHOTO_BYTES,
  ownedPhotoPath,
  photoDimensions,
  photoPath,
  validatePhotoUpload,
} from '../src/domain/photo.ts'
import { createPhotoStorage } from '../src/data/supabase/photos.ts'
import { makeEntry, validFood } from '../src/domain/nutrition.ts'
import type { Food } from '../src/domain/model.ts'

const owner = '11111111-1111-4111-8111-111111111111'
const other = '22222222-2222-4222-8222-222222222222'
const food = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'
const image = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'

test('UUID generation supports HTTP LAN without randomUUID', () => {
  const values = Array.from({ length: 100 }, () => newId())
  assert.equal(new Set(values).size, 100)
  values.forEach((id) =>
    assert.match(id, /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/),
  )
})
test('photo paths enforce ownership, food ID and immutable image ID', () => {
  const path = photoPath(owner, food, image)
  assert.equal(ownedPhotoPath(path, owner, food), true)
  assert.equal(ownedPhotoPath(path, other, food), false)
  assert.equal(ownedPhotoPath(path, owner, image), false)
  assert.throws(() => photoPath(owner, '../other', image))
  assert.equal(ownedPhotoPath(`https://example.com/${path}`, owner), false)
})
test('photo dimensions preserve aspect ratio and never upscale', () => {
  assert.deepEqual(photoDimensions(4000, 3000), { width: 768, height: 576 })
  assert.deepEqual(photoDimensions(3000, 4000), { width: 576, height: 768 })
  assert.deepEqual(photoDimensions(200, 100), { width: 200, height: 100 })
  assert.throws(() => photoDimensions(10000, 10000))
  assert.throws(() => photoDimensions(NaN, 50))
})
test('upload limits reject SVG, empty and oversized images', () => {
  validatePhotoUpload({ type: 'image/jpeg', size: MAX_PHOTO_BYTES })
  for (const value of [
    { type: 'image/svg+xml', size: 50 },
    { type: 'image/jpeg', size: 0 },
    { type: 'image/jpeg', size: MAX_PHOTO_BYTES + 1 },
  ])
    assert.throws(() => validatePhotoUpload(value))
})
test('private image reads share one request and reject foreign paths before network', async () => {
  let reads = 0
  const blob = new Blob(['image'], { type: 'image/jpeg' })
  const client = {
    storage: {
      from: () => ({
        download: async () => {
          reads++
          return { data: blob, error: null }
        },
      }),
    },
  } as unknown as SupabaseClient
  const storage = createPhotoStorage(client, owner)
  const path = photoPath(owner, food, image)
  await Promise.all([storage.read(path), storage.read(path)])
  assert.equal(reads, 1)
  await assert.rejects(storage.read(photoPath(other, food, image)), /không thuộc/)
  assert.equal(reads, 1)
})
test('upload retry reuses matching object after lost response, never overwrites', async () => {
  const file = new File(['image'], 'image.jpg', { type: 'image/jpeg' })
  let uploads = 0
  const client = {
    storage: {
      from: () => ({
        upload: async (_path: string, _file: File, options: { upsert: boolean }) => {
          uploads++
          assert.equal(options.upsert, false)
          return { error: { message: 'Response lost' } }
        },
        download: async () => ({ data: file, error: null }),
      }),
    },
  } as unknown as SupabaseClient
  assert.equal(
    await createPhotoStorage(client, owner).upload(food, image, file),
    photoPath(owner, food, image),
  )
  assert.equal(uploads, 1)
})
test('upload failure preserves caller draft; conflicting content is not accepted', async () => {
  const file = new File(['image'], 'image.jpg', { type: 'image/jpeg' })
  const client = {
    storage: {
      from: () => ({
        upload: async () => ({ error: { message: 'Quota' } }),
        download: async () => ({ data: new Blob(['other']), error: null }),
      }),
    },
  } as unknown as SupabaseClient
  await assert.rejects(
    createPhotoStorage(client, owner).upload(food, image, file),
    /Nội dung món vẫn được giữ/,
  )
  assert.equal(await file.text(), 'image')
})

test('library photo is optional and not copied into diary snapshots', () => {
  const value: Food = {
    id: food,
    name: 'Món',
    basisQuantity: 100,
    basisUnit: 'g',
    servingLabel: '',
    nutrition: { kcal: 200, protein: 10, carbs: 20, fat: 8 },
    description: '',
    icon: 'leaf',
    source: 'manual',
    archived: false,
    photoPath: photoPath(owner, food, image),
  }
  assert.equal(validFood(value), true)
  assert.equal(validFood({ ...value, photoPath: null }), true)
  assert.equal(validFood({ ...value, photoPath: 'https://example.com/public.jpg' }), false)
  const entry = makeEntry(value, 150, '2026-10-14', newId())
  assert.equal(entry.snapshot.photoPath, undefined)
  assert.equal(value.photoPath, photoPath(owner, food, image))
  assert.deepEqual(entry.snapshot.nutrition, value.nutrition)
})

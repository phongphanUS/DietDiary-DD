import { useContext, useEffect, useState } from 'react'
import type { Food } from '../domain/model.ts'
import { FoodPhotoStorage } from './food-photo-context.ts'

export default function FoodPhoto({ food, fallback }: { food: Food; fallback: React.ReactNode }) {
  const storage = useContext(FoodPhotoStorage)
  const [loaded, setLoaded] = useState<{ path: string; src: string } | null>(null)
  const [failed, setFailed] = useState<string | null>(null)
  useEffect(() => {
    const path = food.photoPath
    if (!path || !storage) return
    let active = true
    let objectUrl: string | undefined
    void storage
      .read(path)
      .then((blob) => {
        if (!active) return
        objectUrl = URL.createObjectURL(blob)
        setLoaded({ path, src: objectUrl })
      })
      .catch(() => {
        if (active) setFailed(path)
      })
    return () => {
      active = false
      if (objectUrl) URL.revokeObjectURL(objectUrl)
    }
  }, [food.photoPath, storage])
  const src =
    food.photoDataUrl || (loaded && loaded.path === food.photoPath ? loaded.src : undefined)
  if (!src || failed === src || failed === food.photoPath) return fallback
  return (
    <img
      src={src}
      alt=""
      width={63}
      height={63}
      loading="lazy"
      decoding="async"
      onError={() => setFailed(food.photoPath || src)}
    />
  )
}

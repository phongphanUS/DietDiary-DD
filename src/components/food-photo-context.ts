import { createContext } from 'react'
import type { PhotoStorage } from '../data/supabase/photos.ts'
export const FoodPhotoStorage = createContext<PhotoStorage | undefined>(undefined)

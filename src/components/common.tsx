import { useContext, useEffect, useId, useRef } from 'react'
import type { ReactNode } from 'react'
import { Beef, Croissant, EggFried, Leaf, Milk, Soup, X } from 'lucide-react'
import type { Food, Nutrition } from '../domain/model.ts'

const icons = { egg: EggFried, noodles: Soup, meat: Beef, bun: Croissant, milk: Milk, leaf: Leaf }
import { number } from '../domain/format.ts'
import { SaveFeedback } from './save-feedback.ts'
import FoodPhoto from './FoodPhoto.tsx'

export function FoodIcon({ food, photoFrom }: { food: Food; photoFrom?: Food }) {
  const Icon = icons[food.icon]
  const imageFood = photoFrom ?? food
  const hasPhoto = !!(imageFood.photoPath || imageFood.photoDataUrl)
  return (
    <span className={`food-icon ${food.icon}${hasPhoto ? ' has-photo' : ''}`} aria-hidden="true">
      <FoodPhoto food={imageFood} fallback={<Icon size={23} strokeWidth={1.6} />} />
    </span>
  )
}

export function MacroValues({
  nutrition,
  compact = false,
}: {
  nutrition: Nutrition
  compact?: boolean
}) {
  return (
    <div className={`macro-values ${compact ? 'compact' : ''}`}>
      <span className="protein">
        <i />
        {compact ? 'P' : 'Protein'} <strong>{number(nutrition.protein)} g</strong>
      </span>
      <span className="carbs">
        <i />
        {compact ? 'C' : 'Carbs'} <strong>{number(nutrition.carbs)} g</strong>
      </span>
      <span className="fat">
        <i />
        {compact ? 'F' : 'Fat'} <strong>{number(nutrition.fat)} g</strong>
      </span>
    </div>
  )
}

export function Modal({
  title,
  subtitle,
  children,
  onClose,
}: {
  title: string
  subtitle?: string
  children: ReactNode
  onClose: () => void
}) {
  const ref = useRef<HTMLDialogElement>(null)
  const titleId = useId()
  const feedback = useContext(SaveFeedback)
  useEffect(() => {
    const element = ref.current
    const previous = document.body.style.overflow
    element?.showModal()
    document.body.style.overflow = 'hidden'
    return () => {
      element?.close()
      document.body.style.overflow = previous
    }
  }, [])
  return (
    <dialog
      ref={ref}
      className="modal"
      aria-labelledby={titleId}
      onCancel={onClose}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div className="modal-head">
        <div>
          <h2 id={titleId}>{title}</h2>
          {subtitle && <p>{subtitle}</p>}
        </div>
        <button type="button" className="icon-button" aria-label="Đóng" onClick={onClose}>
          <X size={20} />
        </button>
      </div>
      {feedback.error && (
        <p className="notice" role="alert">
          {feedback.error} Nội dung nhập vẫn được giữ.
        </p>
      )}
      {children}
    </dialog>
  )
}

export function Empty({
  icon,
  title,
  children,
  action,
}: {
  icon: ReactNode
  title: string
  children: ReactNode
  action?: ReactNode
}) {
  return (
    <div className="empty-state">
      <span className="empty-icon">{icon}</span>
      <h3>{title}</h3>
      <p>{children}</p>
      {action}
    </div>
  )
}

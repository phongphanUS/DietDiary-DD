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
  return (
    <span className={`food-icon ${food.icon}`} aria-hidden="true">
      <FoodPhoto food={imageFood} fallback={<Icon size={23} strokeWidth={1.6} />} />
    </span>
  )
}

export function MacroValues({
  nutrition,
  compact = false,
  digits = 1,
}: {
  nutrition: Nutrition
  compact?: boolean
  digits?: number
}) {
  return (
    <div className={`macro-values ${compact ? 'compact' : ''}`}>
      <span className="protein">
        {compact ? (
          <>
            <span className="visually-hidden">Protein</span>
            <span aria-hidden="true">P</span>
          </>
        ) : (
          'Protein'
        )}{' '}
        <strong>{number(nutrition.protein, digits)} g</strong>
      </span>
      <span className="carbs">
        {compact ? (
          <>
            <span className="visually-hidden">Carbs</span>
            <span aria-hidden="true">C</span>
          </>
        ) : (
          'Carbs'
        )}{' '}
        <strong>{number(nutrition.carbs, digits)} g</strong>
      </span>
      <span className="fat">
        {compact ? (
          <>
            <span className="visually-hidden">Fat</span>
            <span aria-hidden="true">F</span>
          </>
        ) : (
          'Fat'
        )}{' '}
        <strong>{number(nutrition.fat, digits)} g</strong>
      </span>
    </div>
  )
}

export function Modal({
  title,
  subtitle,
  children,
  onClose,
  dismissOnBackdrop = false,
}: {
  title: string
  subtitle?: string
  children: ReactNode
  onClose: () => void
  dismissOnBackdrop?: boolean
}) {
  const ref = useRef<HTMLDialogElement>(null)
  const titleId = useId()
  const feedback = useContext(SaveFeedback)
  useEffect(() => {
    const element = ref.current
    const trigger = document.activeElement
    const previous = document.body.style.overflow
    element?.showModal()
    element?.querySelector<HTMLElement>('[data-initial-focus]')?.focus()
    document.body.style.overflow = 'hidden'
    return () => {
      element?.close()
      document.body.style.overflow = previous
      if (trigger instanceof HTMLElement && trigger.isConnected) {
        trigger.focus({ preventScroll: true })
      }
    }
  }, [])
  return (
    <dialog
      ref={ref}
      className="modal"
      aria-labelledby={titleId}
      aria-busy={feedback.saving || undefined}
      onCancel={(event) => {
        event.preventDefault()
        if (!feedback.saving) onClose()
      }}
      onClick={(e) => {
        if (!dismissOnBackdrop || feedback.saving || e.target !== e.currentTarget) return
        const bounds = e.currentTarget.getBoundingClientRect()
        if (
          e.clientX < bounds.left ||
          e.clientX > bounds.right ||
          e.clientY < bounds.top ||
          e.clientY > bounds.bottom
        ) {
          onClose()
        }
      }}
    >
      <div className="modal-head">
        <div>
          <h2 id={titleId}>{title}</h2>
          {subtitle && <p>{subtitle}</p>}
        </div>
        <button
          type="button"
          className="icon-button"
          aria-label="Đóng"
          disabled={feedback.saving}
          onClick={onClose}
        >
          <X size={20} />
        </button>
      </div>
      {feedback.error && (
        <p className="notice" role="alert">
          {feedback.error} Nội dung nhập vẫn được giữ.
        </p>
      )}
      {feedback.saving && (
        <p className="field-help" role="status">
          Đang xử lý…
        </p>
      )}
      <div inert={feedback.saving}>{children}</div>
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
  children?: ReactNode
  action?: ReactNode
}) {
  return (
    <div className="empty-state">
      <span className="empty-icon" aria-hidden="true">
        {icon}
      </span>
      <h3>{title}</h3>
      {children && <p>{children}</p>}
      {action}
    </div>
  )
}

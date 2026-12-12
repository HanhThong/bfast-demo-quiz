import { useEffect, useId, useRef } from 'react'
import type { ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { useTranslation } from 'react-i18next'

import { CrossIcon } from '@/shared/ui/icons.tsx'
import './popup.css'

type PopupProps = {
  title: string
  onClose: () => void
  children: ReactNode
  /** `alertdialog` for a question that must be answered, such as deleting a quiz. */
  role?: 'dialog' | 'alertdialog'
  describedBy?: string
}

/**
 * Rendered into `document.body` through a portal, not where it is used: an ancestor with
 * `backdrop-filter`, `filter`, `transform` or `contain` (the sticky header's frosted glass, say) becomes
 * the containing block of a `position: fixed` descendant, which would shrink the overlay to that
 * ancestor's box and push the popup off screen.
 */
export function Popup({ title, onClose, children, role = 'dialog', describedBy }: PopupProps) {
  const { t } = useTranslation()
  const titleId = useId()
  const box = useRef<HTMLDivElement>(null)
  const close = useRef(onClose)

  useEffect(() => {
    close.current = onClose
  }, [onClose])

  // Once per opening, whatever the parent passes as onClose on later renders.
  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null
    box.current?.querySelector<HTMLElement>('[data-autofocus], button:not(.popup-close), input')?.focus()
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') close.current()
    }
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('keydown', onKeyDown)
      opener?.focus()
    }
  }, [])

  return createPortal(
    <div className="overlay" onClick={(event) => event.target === event.currentTarget && onClose()}>
      <div ref={box} className="popup" role={role} aria-modal="true" aria-labelledby={titleId} aria-describedby={describedBy}>
        <div className="popup-head">
          <h2 id={titleId}>{title}</h2>
          <button className="popup-close icon-button" type="button" aria-label={t('common.close')} onClick={onClose}>
            <CrossIcon />
          </button>
        </div>
        {children}
      </div>
    </div>,
    document.body,
  )
}

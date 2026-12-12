import type { ReactNode } from 'react'

import { FieldErrorIcon } from '@/shared/ui/icons.tsx'
import './field-error.css'

/** Always an icon and words, never colour alone. */
export function FieldError({ id, children }: { id: string; children: ReactNode }) {
  return (
    <p className="field-error" id={id}>
      <FieldErrorIcon />
      <span>{children}</span>
    </p>
  )
}

export function FormError({ children }: { children: ReactNode }) {
  return (
    <p className="form-error" role="alert">
      <FieldErrorIcon />
      <span>{children}</span>
    </p>
  )
}

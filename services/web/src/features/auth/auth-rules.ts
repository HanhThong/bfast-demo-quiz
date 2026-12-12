import type { ErrorCode } from '@/app/i18n/index.ts'

// Checked before anything is sent (TC-1.1.2.3: no request for a password the API would refuse). They
// return the API's own codes, so a field shows the same words either way.

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export function checkEmail(email: string): ErrorCode | null {
  const trimmed = email.trim()
  if (trimmed === '') return 'EMAIL_REQUIRED'
  return EMAIL.test(trimmed) ? null : 'INVALID_EMAIL'
}

/** AC-1.1.2 */
export function checkNewPassword(password: string): ErrorCode | null {
  if (password.length < 8) return 'PASSWORD_TOO_SHORT'
  if (!/\d/.test(password)) return 'PASSWORD_NEEDS_DIGIT'
  if (!/\p{L}/u.test(password)) return 'PASSWORD_NEEDS_LETTER'
  return null
}

/** AC-1.1.4 */
export function checkDisplayName(name: string): ErrorCode | null {
  const length = name.trim().length
  return length >= 2 && length <= 32 ? null : 'INVALID_DISPLAY_NAME'
}

export type RegisterFields = { email: string; password: string; displayName: string }
/** `confirmPassword` is never sent. */
export type RegisterFormFields = RegisterFields & { confirmPassword: string }
export type LoginFields = { email: string; password: string }
export type FieldErrors<T> = Partial<Record<keyof T, ErrorCode>>

/** The second password is only compared with the first: its own rules are the first's. */
export function checkConfirmPassword(password: string, confirmPassword: string): ErrorCode | null {
  if (confirmPassword === '') return 'PASSWORD_CONFIRM_REQUIRED'
  return confirmPassword === password ? null : 'PASSWORDS_DIFFERENT'
}

export function checkRegister(fields: RegisterFormFields): FieldErrors<RegisterFormFields> {
  const errors: FieldErrors<RegisterFormFields> = {}
  const displayName = checkDisplayName(fields.displayName)
  const email = checkEmail(fields.email)
  const password = checkNewPassword(fields.password)
  const confirmPassword = checkConfirmPassword(fields.password, fields.confirmPassword)
  if (displayName !== null) errors.displayName = displayName
  if (email !== null) errors.email = email
  if (password !== null) errors.password = password
  if (confirmPassword !== null) errors.confirmPassword = confirmPassword
  return errors
}

/** Signing in checks only that something was typed: the API says whether it is right. */
export function checkLogin(fields: LoginFields): FieldErrors<LoginFields> {
  const errors: FieldErrors<LoginFields> = {}
  if (fields.email.trim() === '') errors.email = 'EMAIL_REQUIRED'
  if (fields.password === '') errors.password = 'PASSWORD_REQUIRED'
  return errors
}

export function registerFieldOf(code: string | null): keyof RegisterFields | null {
  switch (code) {
    case 'INVALID_EMAIL':
    case 'EMAIL_TAKEN':
      return 'email'
    case 'PASSWORD_TOO_SHORT':
    case 'PASSWORD_NEEDS_DIGIT':
    case 'PASSWORD_NEEDS_LETTER':
      return 'password'
    case 'INVALID_DISPLAY_NAME':
      return 'displayName'
    default:
      return null
  }
}

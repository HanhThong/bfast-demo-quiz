import type { Session } from '@/shared/types.ts'

/** AC-1.2.2: the session survives a reload, until "Sign out" or the token's 7 days are up. */
export const SESSION_STORAGE_KEY = 'quiz.session'

function isSession(value: unknown): value is Session {
  if (typeof value !== 'object' || value === null) return false
  const { token, user } = value as { token?: unknown; user?: unknown }
  if (typeof token !== 'string' || token === '' || typeof user !== 'object' || user === null) return false
  const { id, email, displayName } = user as Record<string, unknown>
  return typeof id === 'string' && typeof email === 'string' && typeof displayName === 'string'
}

/** The JWT's `exp`, in milliseconds. */
export function tokenExpiry(token: string): number | null {
  const payload = token.split('.')[1]
  if (payload === undefined) return null
  try {
    const json = atob(payload.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(payload.length / 4) * 4, '='))
    const { exp } = JSON.parse(json) as { exp?: unknown }
    return typeof exp === 'number' ? exp * 1000 : null
  } catch {
    return null
  }
}

export function loadSession(now = Date.now()): Session | null {
  try {
    const raw = window.localStorage.getItem(SESSION_STORAGE_KEY)
    if (raw === null) return null
    const value: unknown = JSON.parse(raw)
    const expiry = isSession(value) ? tokenExpiry(value.token) : null
    if (isSession(value) && (expiry === null || expiry > now)) return value
  } catch {
    // Unreadable: dropped below.
  }
  clearSession()
  return null
}

export function saveSession(session: Session): void {
  try {
    window.localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(session))
  } catch {
    // No storage (private mode): signed in for this page only.
  }
}

export function clearSession(): void {
  try {
    window.localStorage.removeItem(SESSION_STORAGE_KEY)
  } catch {
    // Nothing kept, nothing to clear.
  }
}

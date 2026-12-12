import { cleanup } from '@testing-library/react'
import { afterEach } from 'vitest'

import { LANGUAGE_STORAGE_KEY, initI18n } from '@/app/i18n/index.ts'

// The screens are checked in English, the tickets' wording.
window.localStorage.setItem(LANGUAGE_STORAGE_KEY, 'en')
initI18n()

/**
 * A browser resolves a relative address against the page; the `Request` of the tests' runtime does
 * not, so RTK Query's calls to `/api/…` would fail before reaching the mocked fetch. Resolved as in a
 * browser, they reach it with the page's origin (http://localhost:3000 in jsdom).
 */
const BaseRequest = globalThis.Request
globalThis.Request = class extends BaseRequest {
  constructor(input: RequestInfo | URL, init?: RequestInit) {
    super(typeof input === 'string' ? new URL(input, window.location.href) : input, init)
  }
} as typeof Request

afterEach(() => {
  cleanup()
  // Only the language stays: every test starts signed out.
  for (const key of Object.keys(window.localStorage)) if (key !== LANGUAGE_STORAGE_KEY) window.localStorage.removeItem(key)
})

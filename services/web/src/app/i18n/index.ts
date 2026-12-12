import i18n from 'i18next'
import { initReactI18next } from 'react-i18next'

import en from './locales/en.json'
import ja from './locales/ja.json'
import vi from './locales/vi.json'

/**
 * In the order the picker lists them. Adding one is a JSON file in locales/ and a line here. Quiz
 * content is never translated, only the interface around it.
 */
export const LANGUAGES = [
  { tag: 'en', native: 'English' },
  { tag: 'vi', native: 'Tiếng Việt' },
  { tag: 'ja', native: '日本語' },
] as const

export type SupportedLanguage = (typeof LANGUAGES)[number]['tag']

export const SUPPORTED_LANGUAGES: readonly SupportedLanguage[] = LANGUAGES.map((language) => language.tag)

export const FALLBACK_LANGUAGE: SupportedLanguage = 'en'
export const LANGUAGE_STORAGE_KEY = 'quiz.language'

/** Plural forms a language may go without: it has those its Intl.PluralRules names, and `_other`. */
type PluralForm = 'zero' | 'one' | 'two' | 'few' | 'many'

/**
 * A catalogue that holds every key of `T`, so a text missing from any language fails the build. A
 * plural key other than `_other` is optional (Vietnamese and Japanese have no `_one`).
 */
type Catalogue<T> = {
  [K in keyof T as K extends `${string}_${PluralForm}` ? never : K]: T[K] extends string ? string : Catalogue<T[K]>
} & {
  [K in keyof T as K extends `${string}_${PluralForm}` ? K : never]?: string
}

const resources = {
  en: { translation: en },
  vi: { translation: vi },
  ja: { translation: ja },
} satisfies Record<SupportedLanguage, { translation: Catalogue<typeof en> }>

function isSupported(value: string | null | undefined): value is SupportedLanguage {
  return SUPPORTED_LANGUAGES.includes(value as SupportedLanguage)
}

function supportedLanguageOf(candidate: string): SupportedLanguage | null {
  const base = candidate.toLowerCase().split('-')[0]
  return isSupported(base) ? base : null
}

export function resolveLanguage(stored: string | null, preferred: readonly string[] = []): SupportedLanguage {
  if (isSupported(stored)) return stored
  for (const candidate of preferred) {
    const found = supportedLanguageOf(candidate)
    if (found !== null) return found
  }
  return FALLBACK_LANGUAGE
}

function readStoredLanguage(): string | null {
  try {
    return window.localStorage.getItem(LANGUAGE_STORAGE_KEY)
  } catch {
    return null
  }
}

let initialised = false

export function initI18n(): typeof i18n {
  if (initialised) return i18n
  initialised = true
  // Assistive tech and CSS :lang() read <html lang>, so it follows i18next rather than stay at what
  // index.html shipped with. Registered before init so the language chosen at startup lands too.
  i18n.on('languageChanged', (language) => {
    document.documentElement.lang = language
  })

  void i18n.use(initReactI18next).init({
    resources,
    lng: resolveLanguage(readStoredLanguage(), window.navigator.languages ?? [window.navigator.language]),
    fallbackLng: FALLBACK_LANGUAGE,
    supportedLngs: SUPPORTED_LANGUAGES,
    load: 'currentOnly',
    interpolation: { escapeValue: false },
    // Resources are bundled: init is synchronous, so the first render is already translated.
    initAsync: false,
  })

  return i18n
}

export async function changeLanguage(language: SupportedLanguage): Promise<void> {
  try {
    window.localStorage.setItem(LANGUAGE_STORAGE_KEY, language)
  } catch {
    // Private mode without storage: the choice still applies to this page.
  }
  await i18n.changeLanguage(language)
}

/**
 * Components pass `i18n.resolvedLanguage` from `useTranslation()` so the value stays reactive; callers
 * outside React read the default.
 */
export function currentLanguage(resolved: string | undefined = i18n.resolvedLanguage): SupportedLanguage {
  return isSupported(resolved) ? resolved : FALLBACK_LANGUAGE
}

/** The API's codes, and the few the forms check before sending anything. */
export type ErrorCode = keyof typeof en.errors

export function isKnownErrorCode(code: string): code is ErrorCode {
  return Object.hasOwn(en.errors, code)
}

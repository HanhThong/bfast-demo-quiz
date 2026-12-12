import { describe, expect, it } from 'vitest'

import { LANGUAGES } from './index.ts'

const catalogues = import.meta.glob<{ default: Record<string, unknown> }>('./locales/*.json', { eager: true })

function entries(node: unknown, prefix = ''): [string, unknown][] {
  if (typeof node !== 'object' || node === null) return [[prefix, node]]
  return Object.entries(node).flatMap(([key, value]) => entries(value, prefix ? `${prefix}.${key}` : key))
}

const withoutPluralSuffix = (key: string) => key.replace(/_(zero|one|two|few|many|other)$/, '')

const catalogue = (tag: string) => catalogues[`./locales/${tag}.json`]!.default
const english = entries(catalogue('en'))

describe('the catalogues (EP-4)', () => {
  it('there is one for each language the picker offers, and no other', () => {
    expect(Object.keys(catalogues).sort()).toEqual(LANGUAGES.map((language) => `./locales/${language.tag}.json`).sort())
  })

  for (const { tag } of LANGUAGES) {
    it(`${tag} has every text en.json has, none left empty, and none more`, () => {
      const own = entries(catalogue(tag))
      expect([...new Set(own.map(([key]) => withoutPluralSuffix(key)))].sort()).toEqual([...new Set(english.map(([key]) => withoutPluralSuffix(key)))].sort())
      for (const [key, value] of own) expect(typeof value === 'string' && value.trim().length > 0, `${tag} ${key}`).toBe(true)
      // Every plural keeps its _other form, the one every language uses.
      for (const [key] of english.filter(([key]) => key.endsWith('_other'))) expect(own.some(([each]) => each === key), `${tag} ${key}`).toBe(true)
    })

    it(`${tag} keeps every {{placeholder}} of the English text`, () => {
      const own = new Map(entries(catalogue(tag)))
      for (const [key, value] of english) {
        const translated = own.get(key) ?? own.get(`${withoutPluralSuffix(key)}_other`)
        const placeholders = (text: unknown) => [...String(text).matchAll(/\{\{(\w+)\}\}/g)].map((found) => found[1]).sort()
        expect(placeholders(translated), `${tag} ${key}`).toEqual(placeholders(value))
      }
    })
  }

  it('the texts the e2e suite reads are worded as the tickets say', () => {
    const en = new Map(entries(catalogue('en')))
    const ja = new Map(entries(catalogue('ja')))
    expect(en.get('home.publicTitle')).toBe('Public quizzes')
    expect(en.get('home.pinLabel')).toBe('Enter PIN')
    expect(ja.get('home.pinLabel')).toBe('PINを入力')
    expect(en.get('home.join')).toBe('Join')
    expect(en.get('errors.PIN_INVALID')).toBe('Wrong PIN')
    expect(ja.get('errors.PIN_INVALID')).toBe('PINが正しくありません')
    expect(en.get('common.genericError')).toBe('Something went wrong, please try again')
    expect(en.get('errors.PASSWORD_TOO_SHORT')).toBe('The password needs at least 8 characters')
    expect(en.get('errors.INVALID_CREDENTIALS')).toBe('Wrong email or password')
    expect(en.get('errors.INVALID_NAME')).toBe('The name needs 2–32 characters')
    expect(en.get('myQuizzes.title')).toBe('My quizzes')
    expect(en.get('myQuizzes.empty')).toBe('You have no quizzes yet')
    expect(en.get('play.multipleHint')).toBe('Select all correct answers')
    expect(en.get('play.unanswered_one')).toBe('{{count}} question left unanswered')
    expect(en.get('play.unanswered_other')).toBe('{{count}} questions left unanswered')
    expect(en.get('result.timedOut')).toBe("Time's up")
    expect(en.get('takers.guest')).toBe('Guest')
  })
})

import { act, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import i18n from 'i18next'
import { afterEach, describe, expect, it } from 'vitest'

import { mockApi } from '@/test/api.ts'
import { publicPage, renderApp } from '@/test/render.tsx'
import { LANGUAGE_STORAGE_KEY, changeLanguage, resolveLanguage } from './index.ts'

describe('the language the app opens in (AC-4.1.1, AC-4.1.2)', () => {
  it('TC-4.1.1.1 the first of the browser\'s languages it speaks: en-US → en', () => {
    expect(resolveLanguage(null, ['en-US', 'vi'])).toBe('en')
    expect(resolveLanguage(null, ['ja-JP'])).toBe('ja')
    expect(resolveLanguage(null, ['de-DE', 'JA', 'en'])).toBe('ja')
  })

  it('TC-4.1.1.2 none of them spoken (fr-FR): English', () => {
    expect(resolveLanguage(null, ['fr-FR', 'de'])).toBe('en')
    expect(resolveLanguage(null, [])).toBe('en')
  })

  it('TC-4.1.2.1 the one saved on this device wins over the browser\'s', () => {
    expect(resolveLanguage('ja', ['vi-VN'])).toBe('ja')
    expect(resolveLanguage('en', ['ja-JP'])).toBe('en')
  })

  it('a saved value it does not speak is ignored', () => {
    expect(resolveLanguage('fr', ['en-GB'])).toBe('en')
    expect(resolveLanguage('xx', [])).toBe('en')
  })
})

describe('the language picker (ST-4.1)', () => {
  afterEach(async () => {
    await act(() => changeLanguage('en'))
  })

  it('TC-4.1.2.1 picking 日本語 changes the screen at once, <html lang> follows, and the choice is saved', async () => {
    mockApi({ 'GET /api/quizzes': { status: 200, body: publicPage() } })
    const user = userEvent.setup()
    renderApp()

    expect(document.documentElement.lang).toBe('en')
    await user.click(screen.getByRole('button', { name: 'Language: English. Change language' }))
    const picker = screen.getByRole('menu', { name: 'Language' })
    expect(within(picker).getByRole('menuitemradio', { name: 'English' }).getAttribute('aria-checked')).toBe('true')
    await user.click(within(picker).getByRole('menuitemradio', { name: '日本語' }))

    expect(screen.getByLabelText('PINを入力')).toBeTruthy()
    expect(screen.getByRole('heading', { name: '公開クイズ' })).toBeTruthy()
    expect(screen.queryByRole('menu')).toBeNull()
    expect(document.documentElement.lang).toBe('ja')
    expect(window.localStorage.getItem(LANGUAGE_STORAGE_KEY)).toBe('ja')
  })

  it('the language menu drops down under its button, moves with the arrow keys and closes on Escape', async () => {
    mockApi({ 'GET /api/quizzes': { status: 200, body: publicPage() } })
    const user = userEvent.setup()
    renderApp()

    const button = screen.getByRole('button', { name: 'Language: English. Change language' })
    expect(button.getAttribute('aria-haspopup')).toBe('menu')
    expect(button.getAttribute('aria-expanded')).toBe('false')
    await user.click(button)
    expect(button.getAttribute('aria-expanded')).toBe('true')
    expect(document.activeElement?.textContent).toContain('English')
    await user.keyboard('{ArrowDown}')
    expect(document.activeElement?.getAttribute('lang')).toBe('vi')
    await user.keyboard('{End}')
    expect(document.activeElement?.getAttribute('lang')).toBe('ja')
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('menu')).toBeNull()
    expect(document.activeElement).toBe(button)
    expect(document.documentElement.lang).toBe('en')

    await user.click(button)
    await user.click(screen.getByRole('heading', { name: 'Public quizzes' }))
    expect(screen.queryByRole('menu')).toBeNull()
  })

  it('TC-4.2.1.1 in English a wrong PIN says "Wrong PIN"', async () => {
    mockApi({ 'GET /api/quizzes': { status: 200, body: publicPage() }, 'POST /api/quizzes/join': { status: 404, body: { code: 'PIN_INVALID' } } })
    await act(() => changeLanguage('en'))
    const user = userEvent.setup()
    renderApp()

    expect(screen.getByRole('heading', { name: 'Public quizzes' })).toBeTruthy()
    await user.type(screen.getByLabelText('Enter PIN'), '000000')
    await user.click(screen.getByRole('button', { name: 'Join' }))
    expect(await screen.findByText('Wrong PIN')).toBeTruthy()
    expect(i18n.resolvedLanguage).toBe('en')
  })

  it('TC-4.2.1.2 in Japanese a wrong PIN says "PINが正しくありません"', async () => {
    mockApi({ 'GET /api/quizzes': { status: 200, body: publicPage() }, 'POST /api/quizzes/join': { status: 404, body: { code: 'PIN_INVALID' } } })
    await act(() => changeLanguage('ja'))
    const user = userEvent.setup()
    renderApp()

    await user.type(screen.getByLabelText('PINを入力'), '000000')
    await user.click(screen.getByRole('button', { name: '参加' }))
    expect(await screen.findByText('PINが正しくありません')).toBeTruthy()
  })

  it('TC-4.2.2.1 in English an unknown code shows the English generic message', async () => {
    mockApi({ 'GET /api/quizzes': { status: 200, body: publicPage() }, 'POST /api/quizzes/join': { status: 400, body: { code: 'SOMETHING_NEW' } } })
    await act(() => changeLanguage('en'))
    const user = userEvent.setup()
    renderApp()

    await user.type(screen.getByLabelText('Enter PIN'), '123456')
    await user.click(screen.getByRole('button', { name: 'Join' }))
    expect(await screen.findByText('Something went wrong, please try again')).toBeTruthy()
  })
})

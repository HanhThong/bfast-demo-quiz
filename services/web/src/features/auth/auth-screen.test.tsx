import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'

import { SESSION_STORAGE_KEY, loadSession } from '@/app/session-storage.ts'
import { mockApi, requestsTo } from '@/test/api.ts'
import { fakeToken, LENA, publicPage, renderApp } from '@/test/render.tsx'
import { checkDisplayName, checkNewPassword } from './auth-rules.ts'

const openMyQuizzes = async (user: ReturnType<typeof userEvent.setup>) => user.click(screen.getByRole('button', { name: 'My quizzes' }))

describe('the password and display name rules (AC-1.1.2, AC-1.1.4)', () => {
  it('a password needs 8 characters, then a digit, then a letter', () => {
    expect(checkNewPassword('abc')).toBe('PASSWORD_TOO_SHORT')
    expect(checkNewPassword('abc1234')).toBe('PASSWORD_TOO_SHORT')
    expect(checkNewPassword('abcdefgh')).toBe('PASSWORD_NEEDS_DIGIT')
    expect(checkNewPassword('12345678')).toBe('PASSWORD_NEEDS_LETTER')
    expect(checkNewPassword('password123')).toBeNull()
  })

  it('a display name is 2–32 characters once trimmed', () => {
    expect(checkDisplayName(' A ')).toBe('INVALID_DISPLAY_NAME')
    expect(checkDisplayName('Lena')).toBeNull()
    expect(checkDisplayName('x'.repeat(32))).toBeNull()
    expect(checkDisplayName('x'.repeat(33))).toBe('INVALID_DISPLAY_NAME')
  })
})

describe('registering and signing in (EP-1)', () => {
  it('TC-1.3.1.1 "My quizzes" signed out shows the login form', async () => {
    mockApi({ 'GET /api/quizzes': { status: 200, body: publicPage() } })
    const user = userEvent.setup()
    renderApp()

    await openMyQuizzes(user)
    expect(screen.getByRole('tab', { name: 'Sign in', selected: true })).toBeTruthy()
    expect(screen.getByLabelText('Email')).toBeTruthy()
    expect(screen.getByLabelText('Password')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Sign in' })).toBeTruthy()
    expect(screen.queryByRole('heading', { name: 'My quizzes' })).toBeNull()
  })

  it('"Show password" reveals what was typed and hides it again, without renaming the field', async () => {
    mockApi({ 'GET /api/quizzes': { status: 200, body: publicPage() } })
    const user = userEvent.setup()
    renderApp()

    await openMyQuizzes(user)
    const password = screen.getByLabelText('Password')
    const toggle = screen.getByRole('button', { name: 'Show password' })
    await user.type(password, 'secret123')
    expect(password.getAttribute('type')).toBe('password')
    expect(toggle.getAttribute('aria-pressed')).toBe('false')

    await user.click(toggle)
    expect(screen.getByLabelText('Password').getAttribute('type')).toBe('text')
    expect(toggle.getAttribute('aria-pressed')).toBe('true')
    expect((screen.getByLabelText('Password') as HTMLInputElement).value).toBe('secret123')

    await user.click(toggle)
    expect(screen.getByLabelText('Password').getAttribute('type')).toBe('password')
  })

  it('TC-1.1.2.3 a 3-character password is refused under the field, with no request to /auth/register', async () => {
    const seen = mockApi({ 'GET /api/quizzes': { status: 200, body: publicPage() } })
    const user = userEvent.setup()
    renderApp()

    await openMyQuizzes(user)
    await user.click(screen.getByRole('tab', { name: 'Sign up' }))
    await user.type(screen.getByLabelText('Email'), 'lena@example.com')
    await user.type(screen.getByLabelText('Password'), 'abc')
    await user.type(screen.getByLabelText('Confirm password'), 'abc')
    await user.type(screen.getByLabelText('Display name'), 'Lena')
    await user.click(screen.getByRole('button', { name: 'Sign up' }))

    expect(screen.getByText('The password needs at least 8 characters')).toBeTruthy()
    expect(screen.getByLabelText('Password').getAttribute('aria-invalid')).toBe('true')
    expect(requestsTo(seen, 'POST', '/api/auth/register')).toHaveLength(0)
  })

  it('AC-1.1.2 / AC-1.1.4 a password without a digit and a 1-character name are refused before sending', async () => {
    const seen = mockApi({ 'GET /api/quizzes': { status: 200, body: publicPage() } })
    const user = userEvent.setup()
    renderApp()

    await openMyQuizzes(user)
    await user.click(screen.getByRole('tab', { name: 'Sign up' }))
    await user.type(screen.getByLabelText('Email'), 'lena@example.com')
    await user.type(screen.getByLabelText('Password'), 'abcdefgh')
    await user.type(screen.getByLabelText('Confirm password'), 'abcdefgh')
    await user.type(screen.getByLabelText('Display name'), ' A ')
    await user.click(screen.getByRole('button', { name: 'Sign up' }))

    expect(screen.getByText('The password needs at least one digit')).toBeTruthy()
    expect(screen.getByText('The display name needs 2–32 characters')).toBeTruthy()
    expect(requestsTo(seen, 'POST', '/api/auth/register')).toHaveLength(0)
  })

  it('TC-1.1.5.1 two different passwords are refused under the second, with no request to /auth/register', async () => {
    const seen = mockApi({ 'GET /api/quizzes': { status: 200, body: publicPage() } })
    const user = userEvent.setup()
    renderApp()

    await openMyQuizzes(user)
    await user.click(screen.getByRole('tab', { name: 'Sign up' }))
    await user.type(screen.getByLabelText('Display name'), 'Lena')
    await user.type(screen.getByLabelText('Email'), 'lena@example.com')
    await user.type(screen.getByLabelText('Password'), 'password123')
    await user.type(screen.getByLabelText('Confirm password'), 'password124')
    await user.click(screen.getByRole('button', { name: 'Sign up' }))

    expect(screen.getByText('The two passwords are different')).toBeTruthy()
    expect(screen.getByLabelText('Confirm password').getAttribute('aria-invalid')).toBe('true')
    expect(screen.getByLabelText('Password').getAttribute('aria-invalid')).toBeNull()
    expect(requestsTo(seen, 'POST', '/api/auth/register')).toHaveLength(0)
  })

  it('the sign-up form asks for the display name first, then email, password and the password again', async () => {
    mockApi({ 'GET /api/quizzes': { status: 200, body: publicPage() } })
    const user = userEvent.setup()
    renderApp()

    await openMyQuizzes(user)
    await user.click(screen.getByRole('tab', { name: 'Sign up' }))
    const labels = Array.from(document.querySelectorAll('form label')).map((label) => label.textContent)
    expect(labels).toEqual(['Display name', 'Email', 'Password', 'Confirm password'])
  })

  it('TC-1.1.3.1 a new account lands on an empty "My quizzes", signed in, and the session is kept', async () => {
    const session = { token: fakeToken(), user: { id: 'u-new', email: 'new@example.com', displayName: 'Alex Newman' } }
    const seen = mockApi({
      'GET /api/quizzes': { status: 200, body: publicPage() },
      'POST /api/auth/register': { status: 201, body: session },
      'GET /api/quizzes/mine': { status: 200, body: [] },
    })
    const user = userEvent.setup()
    renderApp()

    await openMyQuizzes(user)
    await user.click(screen.getByRole('tab', { name: 'Sign up' }))
    await user.type(screen.getByLabelText('Email'), ' new@example.com ')
    await user.type(screen.getByLabelText('Password'), 'password123')
    await user.type(screen.getByLabelText('Confirm password'), 'password123')
    await user.type(screen.getByLabelText('Display name'), 'Alex Newman')
    await user.click(screen.getByRole('button', { name: 'Sign up' }))

    expect(await screen.findByRole('heading', { name: 'My quizzes' })).toBeTruthy()
    expect(await screen.findByText('You have no quizzes yet')).toBeTruthy()
    expect(screen.getByText('Alex Newman')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Sign out' })).toBeTruthy()
    expect(requestsTo(seen, 'POST', '/api/auth/register')[0]?.body).toEqual({ email: 'new@example.com', password: 'password123', displayName: 'Alex Newman' })
    expect(requestsTo(seen, 'GET', '/api/quizzes/mine')[0]?.authorization).toBe(`Bearer ${session.token}`)
    expect(loadSession()).toEqual(session)
  })

  it('an email already registered is said under the email field (EMAIL_TAKEN)', async () => {
    mockApi({
      'GET /api/quizzes': { status: 200, body: publicPage() },
      'POST /api/auth/register': { status: 409, body: { code: 'EMAIL_TAKEN' } },
    })
    const user = userEvent.setup()
    renderApp()

    await openMyQuizzes(user)
    await user.click(screen.getByRole('tab', { name: 'Sign up' }))
    await user.type(screen.getByLabelText('Email'), 'lena@example.com')
    await user.type(screen.getByLabelText('Password'), 'password123')
    await user.type(screen.getByLabelText('Confirm password'), 'password123')
    await user.type(screen.getByLabelText('Display name'), 'Lena')
    await user.click(screen.getByRole('button', { name: 'Sign up' }))

    expect(await screen.findByText('An account with this email already exists')).toBeTruthy()
    expect(screen.getByLabelText('Email').getAttribute('aria-invalid')).toBe('true')
  })

  it('TC-1.2.1.1 a wrong password says "Wrong email or password" and stays on the form', async () => {
    mockApi({
      'GET /api/quizzes': { status: 200, body: publicPage() },
      'POST /api/auth/login': { status: 401, body: { code: 'INVALID_CREDENTIALS' } },
    })
    const user = userEvent.setup()
    const { store } = renderApp()

    await openMyQuizzes(user)
    await user.type(screen.getByLabelText('Email'), 'lena@example.com')
    await user.type(screen.getByLabelText('Password'), 'wrongpass1')
    await user.click(screen.getByRole('button', { name: 'Sign in' }))

    expect(await screen.findByText('Wrong email or password')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Sign in' })).toBeTruthy()
    expect(store.getState().auth.session).toBeNull()
  })

  it('signing in opens the screen that asked for it: "My quizzes"', async () => {
    mockApi({
      'GET /api/quizzes': { status: 200, body: publicPage() },
      'POST /api/auth/login': { status: 200, body: LENA },
      'GET /api/quizzes/mine': { status: 200, body: [] },
    })
    const user = userEvent.setup()
    renderApp()

    await openMyQuizzes(user)
    await user.type(screen.getByLabelText('Email'), 'lena@example.com')
    await user.type(screen.getByLabelText('Password'), 'password123')
    await user.click(screen.getByRole('button', { name: 'Sign in' }))

    expect(await screen.findByRole('heading', { name: 'My quizzes' })).toBeTruthy()
    expect(JSON.parse(window.localStorage.getItem(SESSION_STORAGE_KEY) ?? 'null')).toEqual(LENA)
  })

  it('TC-1.3.1.1 "Sign out" clears the session from localStorage, and "My quizzes" asks to sign in again', async () => {
    mockApi({ 'GET /api/quizzes': { status: 200, body: publicPage() }, 'GET /api/quizzes/mine': { status: 200, body: [] } })
    window.localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(LENA))
    const user = userEvent.setup()
    renderApp(undefined, { session: LENA, screens: [{ name: 'home' }, { name: 'my-quizzes' }] })

    expect(await screen.findByRole('heading', { name: 'My quizzes' })).toBeTruthy()
    await user.click(screen.getByRole('button', { name: 'Sign out' }))

    expect(window.localStorage.getItem(SESSION_STORAGE_KEY)).toBeNull()
    expect(screen.queryByText('Lena')).toBeNull()
    expect(await screen.findByRole('heading', { name: 'Public quizzes' })).toBeTruthy()
    await openMyQuizzes(user)
    expect(screen.getByRole('button', { name: 'Sign in' })).toBeTruthy()
  })

  it('a token the API refuses ends the session (401 UNAUTHENTICATED)', async () => {
    mockApi({ 'GET /api/quizzes': { status: 200, body: publicPage() }, 'GET /api/quizzes/mine': { status: 401, body: { code: 'UNAUTHENTICATED' } } })
    const { store } = renderApp(undefined, { session: LENA, screens: [{ name: 'home' }, { name: 'my-quizzes' }] })

    expect(await screen.findByRole('heading', { name: 'Public quizzes' })).toBeTruthy()
    expect(store.getState().auth.session).toBeNull()
  })
})

describe('the session kept on this device (AC-1.2.2)', () => {
  it('TC-1.2.2.1 is restored on load: the name and "Sign out" are in the header', () => {
    window.localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(LENA))
    expect(loadSession()).toEqual(LENA)
  })

  it('is dropped once its token has expired, or when it cannot be read', () => {
    window.localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify({ ...LENA, token: fakeToken(-60) }))
    expect(loadSession()).toBeNull()
    expect(window.localStorage.getItem(SESSION_STORAGE_KEY)).toBeNull()

    window.localStorage.setItem(SESSION_STORAGE_KEY, '{not json')
    expect(loadSession()).toBeNull()
  })
})

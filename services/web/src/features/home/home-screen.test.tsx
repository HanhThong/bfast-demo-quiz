import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'

import { pageNumbers } from '@/shared/ui/page-numbers.ts'
import { mockApi, requestsTo } from '@/test/api.ts'
import { PLAY_QUIZ, PUBLIC_QUIZZES, previewOf, publicPage, renderApp } from '@/test/render.tsx'

const pinField = () => screen.getByLabelText('Enter PIN')
const joinButton = () => screen.getByRole('button', { name: 'Join' })

describe('the home screen (ST-3.1, ST-3.2)', () => {
  it('lists the public quizzes under "Public quizzes", with their question count and author', async () => {
    mockApi({ 'GET /api/quizzes': { status: 200, body: publicPage(PUBLIC_QUIZZES) } })
    renderApp()

    const list = await screen.findByRole('list', { name: 'Public quizzes' })
    const items = within(list).getAllByRole('listitem')
    expect(items).toHaveLength(2)
    expect(within(items[0]!).getByRole('button', { name: 'Capital cities' })).toBeTruthy()
    expect(within(items[0]!).getByText(/5 questions · by Ms\. Carter/)).toBeTruthy()
    expect(within(items[1]!).getByText(/1:30 time limit/)).toBeTruthy()
  })

  it("AC-3.1.5 a card shows its first question's image as the preview, or a drawn cover when it has none", async () => {
    mockApi({ 'GET /api/quizzes': { status: 200, body: publicPage(PUBLIC_QUIZZES) } })
    renderApp()

    const items = within(await screen.findByRole('list', { name: 'Public quizzes' })).getAllByRole('listitem')
    expect(within(items[0]!).getByRole('img', { name: 'Preview of Capital cities' }).getAttribute('src')).toBe('/api/images/img-1')
    expect(within(items[1]!).queryByRole('img')).toBeNull()
    expect(items[1]!.querySelector('.quiz-cover-art')).not.toBeNull()
  })

  it('ST-3.5 a topic chip asks for that topic from page 1, and the pages ask for theirs', async () => {
    const seen = mockApi({
      'GET /api/quizzes': (request) => ({
        status: 200,
        body: publicPage(PUBLIC_QUIZZES, { page: Number(request.search.get('page')), total: 30 }),
      }),
    })
    const user = userEvent.setup()
    renderApp()

    expect(await screen.findByText('1–2 of 30')).toBeTruthy()
    const pages = screen.getByRole('navigation', { name: 'Pages' })
    expect(within(pages).getByRole('button', { name: 'Page 1' }).getAttribute('aria-current')).toBe('page')
    expect(within(pages).getByRole('button', { name: 'Page 3' })).toBeTruthy()
    await user.click(within(pages).getByRole('button', { name: 'Next' }))
    await screen.findByText('13–14 of 30')

    const topics = screen.getByRole('group', { name: 'Topics' })
    expect(within(topics).getByRole('button', { name: /^All/ }).getAttribute('aria-pressed')).toBe('true')
    await user.click(within(topics).getByRole('button', { name: /^Maths/ }))
    await screen.findByText('1–2 of 30')
    const asked = requestsTo(seen, 'GET', '/api/quizzes').map((request) => Object.fromEntries(request.search))
    expect(asked.at(0)).toEqual({ page: '1', pageSize: '12' })
    expect(asked).toContainEqual({ page: '2', pageSize: '12' })
    expect(asked.at(-1)).toEqual({ page: '1', pageSize: '12', topic: 'math' })
  })

  it('offers the first and last page, the current one and its neighbours, and … for the rest', () => {
    expect(pageNumbers(1, 1)).toEqual([1])
    expect(pageNumbers(1, 3)).toEqual([1, 2, 3])
    expect(pageNumbers(1, 10)).toEqual([1, 2, null, 10])
    expect(pageNumbers(5, 10)).toEqual([1, null, 4, 5, 6, null, 10])
    expect(pageNumbers(3, 10)).toEqual([1, 2, 3, 4, null, 10])
    expect(pageNumbers(10, 10)).toEqual([1, null, 9, 10])
  })

  it('says so when there is no public quiz', async () => {
    mockApi({ 'GET /api/quizzes': { status: 200, body: publicPage() } })
    renderApp()
    expect(await screen.findByText('No public quizzes yet')).toBeTruthy()
  })

  it('TC-3.2.2.2 "Join" stays off until the PIN is 6 digits, and no request goes to /quizzes/join', async () => {
    const seen = mockApi({ 'GET /api/quizzes': { status: 200, body: publicPage() } })
    const user = userEvent.setup()
    renderApp()

    await user.type(pinField(), '4829')
    expect((joinButton() as HTMLButtonElement).disabled).toBe(true)
    await user.type(pinField(), '1{Enter}')
    expect((joinButton() as HTMLButtonElement).disabled).toBe(true)
    await user.type(pinField(), 'a')
    expect((joinButton() as HTMLButtonElement).disabled).toBe(true)
    // A letter never lands in the field: it holds digits only, six at most.
    expect((pinField() as HTMLInputElement).value).toBe('48291')
    await user.type(pinField(), '2 34')
    expect((pinField() as HTMLInputElement).value).toBe('482912')
    expect(requestsTo(seen, 'POST', '/api/quizzes/join')).toHaveLength(0)
  })

  it('AC-3.2.1 a right PIN, spaces around it, opens the quiz to play', async () => {
    const seen = mockApi({
      'GET /api/quizzes': { status: 200, body: publicPage() },
      'POST /api/quizzes/join': { status: 200, body: { quizId: 'q-1', joinToken: 'jt-1' } },
      'GET /api/quizzes/:id': { status: 200, body: previewOf(PLAY_QUIZ) },
    })
    const user = userEvent.setup()
    renderApp()

    await user.type(pinField(), ' 482913 ')
    expect((joinButton() as HTMLButtonElement).disabled).toBe(false)
    await user.click(joinButton())

    expect(await screen.findByRole('heading', { name: 'Capital cities' })).toBeTruthy()
    expect(screen.getByLabelText('Your name')).toBeTruthy()
    expect(requestsTo(seen, 'POST', '/api/quizzes/join')[0]?.body).toEqual({ pin: '482913' })
    const opened = requestsTo(seen, 'GET', '/api/quizzes/q-1')[0]
    expect(opened?.joinToken).toBe('jt-1')
    expect(opened?.search.has('joinToken')).toBe(false)
  })

  it('TC-3.2.2.1 a wrong PIN says "Wrong PIN"', async () => {
    mockApi({
      'GET /api/quizzes': { status: 200, body: publicPage() },
      'POST /api/quizzes/join': { status: 404, body: { code: 'PIN_INVALID' } },
    })
    const user = userEvent.setup()
    renderApp()

    await user.type(pinField(), '000000')
    await user.click(joinButton())
    expect(await screen.findByText('Wrong PIN')).toBeTruthy()
  })

  it('too many wrong PINs says to wait a minute (PIN_LOCKED)', async () => {
    mockApi({
      'GET /api/quizzes': { status: 200, body: publicPage() },
      'POST /api/quizzes/join': { status: 429, body: { code: 'PIN_LOCKED' } },
    })
    const user = userEvent.setup()
    renderApp()

    await user.type(pinField(), '000000')
    await user.click(joinButton())
    expect(await screen.findByText('Too many wrong PINs. Try again in a minute')).toBeTruthy()
  })

  it('TC-4.2.2.1 a code with no translation shows "Something went wrong, please try again", never the code', async () => {
    mockApi({
      'GET /api/quizzes': { status: 200, body: publicPage() },
      'POST /api/quizzes/join': { status: 400, body: { code: 'SOMETHING_NEW' } },
    })
    const user = userEvent.setup()
    const { container } = renderApp()

    await user.type(pinField(), '123456')
    await user.click(joinButton())
    expect(await screen.findByText('Something went wrong, please try again')).toBeTruthy()
    expect(container.textContent).not.toContain('SOMETHING_NEW')
    expect(container.textContent).not.toContain('errors.')
  })

  it('a failure with no code at all (a proxy page, no network) also shows the generic message', async () => {
    mockApi({
      'GET /api/quizzes': { status: 200, body: publicPage() },
      'POST /api/quizzes/join': { status: 502 },
    })
    const user = userEvent.setup()
    renderApp()

    await user.type(pinField(), '123456')
    await user.click(joinButton())
    expect(await screen.findByText('Something went wrong, please try again')).toBeTruthy()
  })
})

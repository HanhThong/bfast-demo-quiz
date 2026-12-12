import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import { mockApi, requestsTo } from '@/test/api.ts'
import { LENA, MY_QUIZZES, OWNER_QUIZ, renderApp } from '@/test/render.tsx'
import type { MyQuiz } from './my-quizzes-types.ts'

const MY_QUIZZES_SCREEN = [{ name: 'home' as const }, { name: 'my-quizzes' as const }]

const quizRow = (title: string) => screen.getByRole('listitem', { name: title })

describe('"My quizzes" (EP-2)', () => {
  it('TC-1.1.3.1 a new account sees "You have no quizzes yet" and "Create quiz"', async () => {
    mockApi({ 'GET /api/quizzes/mine': { status: 200, body: [] } })
    renderApp(undefined, { session: LENA, screens: MY_QUIZZES_SCREEN })

    expect(screen.getByRole('heading', { name: 'My quizzes' })).toBeTruthy()
    expect(await screen.findByText('You have no quizzes yet')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Create quiz' })).toBeTruthy()
  })

  it('lists each quiz with its submissions; a private one shows its PIN with "Copy" and "Change PIN"', async () => {
    mockApi({ 'GET /api/quizzes/mine': { status: 200, body: MY_QUIZZES } })
    renderApp(undefined, { session: LENA, screens: MY_QUIZZES_SCREEN })

    await screen.findByRole('listitem', { name: '15-minute check' })
    const privateRow = within(quizRow('15-minute check'))
    expect(privateRow.getByText('482913')).toBeTruthy()
    expect(privateRow.getByRole('button', { name: 'Copy' })).toBeTruthy()
    expect(privateRow.getByRole('button', { name: 'Change PIN' })).toBeTruthy()
    expect((privateRow.getByRole('checkbox', { name: 'Private' }) as HTMLInputElement).checked).toBe(true)
    expect(privateRow.getByText(/2 submissions/)).toBeTruthy()

    const publicRow = within(quizRow('Chapter 1 review'))
    expect(publicRow.queryByRole('button', { name: 'Copy' })).toBeNull()
    expect((publicRow.getByRole('checkbox', { name: 'Private' }) as HTMLInputElement).checked).toBe(false)
  })

  it('AC-2.2.1 ticking "Private" sends visibility private, and the PIN the API gave shows', async () => {
    let quizzes: MyQuiz[] = [MY_QUIZZES[1]!]
    const seen = mockApi({
      'GET /api/quizzes/mine': () => ({ status: 200, body: quizzes }),
      'PUT /api/quizzes/:id': (request) => {
        quizzes = [{ ...MY_QUIZZES[1]!, visibility: 'private', pin: '135790' }]
        return { status: 200, body: { ...OWNER_QUIZ, ...(request.body as object), pin: '135790' } }
      },
    })
    const user = userEvent.setup()
    renderApp(undefined, { session: LENA, screens: MY_QUIZZES_SCREEN })

    await user.click(await screen.findByRole('checkbox', { name: 'Private' }))

    expect(await screen.findByText('135790')).toBeTruthy()
    expect(requestsTo(seen, 'PUT', '/api/quizzes/m-2')[0]?.body).toEqual({ visibility: 'private' })
  })

  it('"Copy" puts the PIN on the clipboard; "Change PIN" asks for a new one', async () => {
    let pin = '482913'
    const seen = mockApi({
      'GET /api/quizzes/mine': () => ({ status: 200, body: [{ ...MY_QUIZZES[0]!, pin }] }),
      'PUT /api/quizzes/:id/pin': () => {
        pin = '246810'
        return { status: 200, body: { pin } }
      },
    })
    const user = userEvent.setup()
    const writeText = vi.spyOn(navigator.clipboard, 'writeText')
    renderApp(undefined, { session: LENA, screens: MY_QUIZZES_SCREEN })

    await user.click(await screen.findByRole('button', { name: 'Copy' }))
    expect(writeText).toHaveBeenCalledWith('482913')
    expect(screen.getByRole('status').textContent).toBe('PIN copied')

    await user.click(screen.getByRole('button', { name: 'Change PIN' }))
    expect(await screen.findByText('246810')).toBeTruthy()
    expect(requestsTo(seen, 'PUT', '/api/quizzes/m-1/pin')).toHaveLength(1)
  })

  it('AC-2.5.2 "Delete" asks first; "Cancel" keeps the quiz, the confirmation deletes it', async () => {
    let quizzes = MY_QUIZZES
    const seen = mockApi({
      'GET /api/quizzes/mine': () => ({ status: 200, body: quizzes }),
      'DELETE /api/quizzes/:id': (_request, { id }) => {
        quizzes = quizzes.filter((quiz) => quiz.id !== id)
        return { status: 204 }
      },
    })
    const user = userEvent.setup()
    renderApp(undefined, { session: LENA, screens: MY_QUIZZES_SCREEN })

    await screen.findByRole('listitem', { name: 'Chapter 1 review' })
    await user.click(within(quizRow('Chapter 1 review')).getByRole('button', { name: 'Delete' }))
    const dialog = screen.getByRole('alertdialog', { name: 'Delete this quiz?' })
    expect(within(dialog).getByText(/“Chapter 1 review”/)).toBeTruthy()
    await user.click(within(dialog).getByRole('button', { name: 'Cancel' }))
    expect(screen.queryByRole('alertdialog')).toBeNull()
    expect(requestsTo(seen, 'DELETE', '/api/quizzes/m-2')).toHaveLength(0)

    await user.click(within(quizRow('Chapter 1 review')).getByRole('button', { name: 'Delete' }))
    await user.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Delete' }))
    await waitFor(() => expect(screen.queryByRole('listitem', { name: 'Chapter 1 review' })).toBeNull())
    expect(requestsTo(seen, 'DELETE', '/api/quizzes/m-2')).toHaveLength(1)
  })

  it('"Takers" opens the takers of that quiz', async () => {
    mockApi({ 'GET /api/quizzes/mine': { status: 200, body: MY_QUIZZES }, 'GET /api/quizzes/:id/attempts': { status: 200, body: { items: [], total: 0, page: 1, pageSize: 50 } } })
    const user = userEvent.setup()
    renderApp(undefined, { session: LENA, screens: MY_QUIZZES_SCREEN })

    await screen.findByRole('listitem', { name: '15-minute check' })
    await user.click(within(quizRow('15-minute check')).getByRole('button', { name: 'Takers' }))
    expect(screen.getByRole('heading', { name: 'Takers' })).toBeTruthy()
    expect(screen.getByText('15-minute check')).toBeTruthy()
  })

  it('the dashboard sums the list in four tiles, and each card shows Public or Private', async () => {
    mockApi({ 'GET /api/quizzes/mine': { status: 200, body: MY_QUIZZES } })
    renderApp(undefined, { session: LENA, screens: MY_QUIZZES_SCREEN })

    await screen.findByRole('listitem', { name: '15-minute check' })
    const tiles = screen.getAllByRole('definition').map((value) => `${value.previousElementSibling?.textContent}: ${value.textContent}`)
    expect(tiles).toEqual(['Quizzes: 2', 'Private quizzes: 1', 'Submissions: 2', 'Questions: 7'])
    expect(within(quizRow('15-minute check')).getByText('Private', { selector: '.badge' })).toBeTruthy()
    expect(within(quizRow('Chapter 1 review')).getByText('Public', { selector: '.badge' })).toBeTruthy()
    expect(screen.getAllByRole('button', { name: 'Create quiz' })).toHaveLength(1)
  })

  it('with no quiz, the empty state has the one "Create quiz", which opens the editor', async () => {
    mockApi({ 'GET /api/quizzes/mine': { status: 200, body: [] } })
    const user = userEvent.setup()
    renderApp(undefined, { session: LENA, screens: MY_QUIZZES_SCREEN })

    await screen.findByText('You have no quizzes yet')
    expect(screen.queryByRole('definition')).toBeNull()
    await user.click(screen.getByRole('button', { name: 'Create quiz' }))
    expect(screen.getByRole('heading', { name: 'New quiz' })).toBeTruthy()
  })
})

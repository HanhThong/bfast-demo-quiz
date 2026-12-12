import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'

import { mockApi, requestsTo } from '@/test/api.ts'
import { LENA, TAKERS, renderApp } from '@/test/render.tsx'
import type { Taker } from './takers-types.ts'

const pageOf = (items: Taker[], total = items.length) => ({ items, total, page: 1, pageSize: 50 })

const TAKERS_SCREEN = [{ name: 'home' as const }, { name: 'my-quizzes' as const }, { name: 'takers' as const, quizId: 'm-1', title: '15-minute check' }]

describe('"Takers" (ST-2.6)', () => {
  it('TC-2.6.1.2 one row per submission, newest first: Lena (account) above Sam (Guest)', async () => {
    // Sent oldest first on purpose: the table is newest first whatever order it arrives in.
    const seen = mockApi({ 'GET /api/quizzes/:id/attempts': { status: 200, body: pageOf([...TAKERS].reverse()) } })
    renderApp(undefined, { session: LENA, screens: TAKERS_SCREEN })

    expect(screen.getByRole('heading', { name: 'Takers' })).toBeTruthy()
    const table = await screen.findByRole('table', { name: 'Takers' })
    const headers = within(table).getAllByRole('columnheader').map((header) => header.textContent)
    expect(headers).toEqual(['Name', 'Type', 'Score', 'Submitted at', 'Duration'])

    const rows = within(table).getAllByRole('row').slice(1)
    expect(rows).toHaveLength(2)
    const cells = rows.map((row) => within(row).getAllByRole('cell').map((cell) => cell.textContent))
    expect(cells[0]?.[0]).toBe('Lena')
    expect(cells[0]?.[1]).toBe('Account')
    expect(cells[0]?.[2]).toBe('3/3')
    expect(cells[0]?.[4]).toBe('1:05')
    expect(cells[1]?.slice(0, 3)).toEqual(['Sam', 'Guest', '1/3'])
    expect(cells[1]?.[4]).toBe('0:42')
    expect(rows[0]!.querySelector('time')?.getAttribute('dateTime')).toBe('2026-11-28T09:01:00Z')
    expect(requestsTo(seen, 'GET', '/api/quizzes/m-1/attempts')[0]?.authorization).toBe(`Bearer ${LENA.token}`)
  })

  it('says so when nobody has submitted yet', async () => {
    mockApi({ 'GET /api/quizzes/:id/attempts': { status: 200, body: pageOf([]) } })
    renderApp(undefined, { session: LENA, screens: TAKERS_SCREEN })
    expect(await screen.findByText('Nobody has submitted this quiz yet')).toBeTruthy()
  })

  it('a long list comes a page at a time, and the pager asks for the next one', async () => {
    const seen = mockApi({
      'GET /api/quizzes/:id/attempts': (request) => ({ status: 200, body: { ...pageOf(TAKERS, 120), page: Number(request.search.get('page')) } }),
    })
    renderApp(undefined, { session: LENA, screens: TAKERS_SCREEN })
    await screen.findByRole('navigation', { name: 'Pages' })
    await userEvent.setup().click(screen.getByRole('button', { name: 'Page 2' }))
    await waitFor(() => expect(requestsTo(seen, 'GET', '/api/quizzes/m-1/attempts').map((each) => each.search.get('page'))).toEqual(['1', '2']))
  })

  it("someone else's quiz says so (NOT_OWNER)", async () => {
    mockApi({ 'GET /api/quizzes/:id/attempts': { status: 403, body: { code: 'NOT_OWNER' } } })
    renderApp(undefined, { session: LENA, screens: TAKERS_SCREEN })
    expect(await screen.findByText('This quiz belongs to someone else')).toBeTruthy()
  })
})

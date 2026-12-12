import type { Locator, Page } from '@playwright/test'

export type TakerRow = { row: Locator; name: Locator; account: Locator; score: Locator }

/** Who took one of the teacher's quizzes: name, Guest or Account, and score, newest first. */
export class TakersPage {
  private readonly page: Page
  readonly heading: Locator
  /** The data rows, without the header row. */
  readonly rows: Locator

  constructor(page: Page) {
    this.page = page
    this.heading = page.getByRole('heading', { name: 'Takers' })
    this.rows = page.getByRole('table').getByRole('row').filter({ has: page.getByRole('cell') })
  }

  /** `index` counts from 0, newest first. */
  takerAt(index: number): TakerRow {
    return this.cells(this.rows.nth(index))
  }

  taker(name: string): TakerRow {
    return this.cells(this.page.getByRole('row').filter({ hasText: name }))
  }

  private cells(row: Locator): TakerRow {
    const cells = row.getByRole('cell')
    return { row, name: cells.nth(0), account: cells.nth(1), score: cells.nth(2) }
  }
}

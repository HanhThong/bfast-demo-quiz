import type { Locator, Page } from '@playwright/test'

/** The page numbers under a paged list, with Previous and Next. */
export class Pager {
  readonly root: Locator
  readonly previousButton: Locator
  readonly nextButton: Locator

  constructor(page: Page) {
    this.root = page.getByRole('navigation', { name: 'Pages' })
    this.previousButton = this.root.getByRole('button', { name: 'Previous' })
    this.nextButton = this.root.getByRole('button', { name: 'Next' })
  }

  /** The current one carries aria-current="page". */
  pageButton(number: number): Locator {
    return this.root.getByRole('button', { name: `Page ${number}`, exact: true })
  }

  async next(): Promise<void> {
    await this.nextButton.click()
  }
}

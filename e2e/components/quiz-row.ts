import type { Locator } from '@playwright/test'

/** One quiz on My quizzes: its privacy switch, its PIN, and the way to its takers. */
export class QuizRow {
  readonly root: Locator
  /** Controlled by the server's answer: it shows checked once the change is saved, not on the click. */
  readonly privateToggle: Locator
  readonly pin: Locator
  readonly copyPinButton: Locator
  /** Says "PIN copied" once the PIN is on the clipboard. */
  readonly status: Locator
  readonly takersButton: Locator

  constructor(root: Locator) {
    this.root = root
    this.privateToggle = root.getByRole('checkbox', { name: 'Private' })
    this.pin = root.getByTestId('quiz-pin')
    this.copyPinButton = root.getByRole('button', { name: 'Copy' })
    this.status = root.getByRole('status')
    this.takersButton = root.getByRole('button', { name: 'Takers' })
  }

  async togglePrivate(): Promise<void> {
    await this.privateToggle.click()
  }

  async copyPin(): Promise<void> {
    await this.copyPinButton.click()
  }

  async openTakers(): Promise<void> {
    await this.takersButton.click()
  }
}

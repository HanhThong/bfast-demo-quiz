import type { Locator, Page } from '@playwright/test'

/** Playing a quiz: the name a guest types, then the questions, the countdown and Submit. */
export class PlayPage {
  private readonly page: Page
  readonly nameInput: Locator
  readonly startButton: Locator
  readonly nameErrorMessage: Locator
  /** Every question on the screen. */
  readonly questions: Locator
  readonly unansweredNotice: Locator
  readonly timer: Locator
  readonly submitButton: Locator

  constructor(page: Page) {
    this.page = page
    this.nameInput = page.getByLabel('Your name')
    this.startButton = page.getByRole('button', { name: 'Start' })
    this.nameErrorMessage = page.getByText('The name needs 2–32 characters')
    this.questions = page.getByRole('group', { name: /^Question \d+ / })
    this.unansweredNotice = page.getByText(/left unanswered/)
    this.timer = page.getByRole('timer')
    this.submitButton = page.getByRole('button', { name: 'Submit' })
  }

  quizHeading(title: string): Locator {
    return this.page.getByRole('heading', { name: title })
  }

  /** `number` counts from 1: the group whose name starts with "Question <number> ". */
  question(number: number): Locator {
    return this.page.getByRole('group', { name: new RegExp(`^Question ${number} `) })
  }

  /** Types a name and presses Start, whatever the form then says. */
  async enterName(name: string): Promise<void> {
    await this.nameInput.fill(name)
    await this.startButton.click()
  }

  /** Plays as a guest called `name`, and waits for the first question. */
  async startAsGuest(name: string): Promise<void> {
    await this.enterName(name)
    await this.question(1).waitFor()
  }

  /** Picks the answer whose text is `option`: a radio on a single-answer question, a checkbox on the others. */
  async choose(number: number, option: string): Promise<void> {
    const question = this.question(number)
    await question.getByRole('radio', { name: option, exact: true }).or(question.getByRole('checkbox', { name: option, exact: true })).check()
  }

  /** Picks the first answer of every question, and says how many questions there were. */
  async answerEveryQuestion(): Promise<number> {
    const count = await this.questions.count()
    for (let index = 0; index < count; index++) await this.questions.nth(index).locator('input').first().check()
    return count
  }

  async submit(): Promise<void> {
    await this.submitButton.click()
  }
}

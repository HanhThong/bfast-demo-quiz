import type { Locator, Page } from '@playwright/test'
import { Pager } from '../components/pager.ts'

/** The home page: joining a private quiz with its PIN, and browsing the public quizzes by topic. */
export class HomePage {
  private readonly page: Page
  readonly pinInput: Locator
  readonly joinButton: Locator
  readonly wrongPinMessage: Locator
  readonly unknownErrorMessage: Locator
  readonly topics: Locator
  readonly publicQuizzes: Locator
  /** The quiz cards, newest first. */
  readonly cards: Locator
  readonly pager: Pager

  constructor(page: Page) {
    this.page = page
    this.pinInput = page.getByLabel('Enter PIN')
    this.joinButton = page.getByRole('button', { name: 'Join' })
    this.wrongPinMessage = page.getByText('Wrong PIN', { exact: true })
    this.unknownErrorMessage = page.getByText('Something went wrong, please try again', { exact: true })
    this.topics = page.getByRole('group', { name: 'Topics' })
    this.publicQuizzes = page.getByRole('list', { name: 'Public quizzes' })
    this.cards = this.publicQuizzes.getByRole('listitem')
    this.pager = new Pager(page)
  }

  async goto(): Promise<void> {
    await this.page.goto('/')
  }

  async joinWithPin(pin: string): Promise<void> {
    await this.pinInput.fill(pin)
    await this.joinButton.click()
  }

  /** The button that opens a public quiz, by its exact title. */
  quizButton(title: string): Locator {
    return this.publicQuizzes.getByRole('button', { name: title, exact: true })
  }

  quizCard(title: string): Locator {
    return this.cards.filter({ has: this.page.getByRole('button', { name: title, exact: true }) })
  }

  /** The card's picture: the first question's image, if the quiz has one. */
  quizPreview(title: string): Locator {
    return this.quizCard(title).getByRole('img', { name: `Preview of ${title}` })
  }

  async openQuiz(title: string): Promise<void> {
    await this.goto()
    await this.quizButton(title).click()
  }

  async openNewestQuiz(): Promise<void> {
    await this.goto()
    await this.publicQuizzes.getByRole('button').first().click()
  }

  /** A topic's button starts with its name and ends with how many quizzes it has; `All` is one too. */
  topic(name: string): Locator {
    return this.topics.getByRole('button', { name: new RegExp(`^${name}`) })
  }

  async pickTopic(name: string): Promise<void> {
    await this.topic(name).click()
  }
}

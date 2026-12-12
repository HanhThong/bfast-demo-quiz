import type { Locator, Page } from '@playwright/test'

/** The result of an attempt: the score, who played, and whether each question was right. */
export class ResultPage {
  private readonly page: Page
  readonly heading: Locator
  /** "<right>/<questions>" */
  readonly score: Locator
  readonly timeUpMessage: Locator
  /** The page never shows the correct answers: a player who saw them could play again for full marks. */
  readonly correctAnswerHints: Locator

  constructor(page: Page) {
    this.page = page
    this.heading = page.getByRole('heading', { name: 'Result' })
    this.score = page.getByTestId('score')
    this.timeUpMessage = page.getByText("Time's up", { exact: true })
    this.correctAnswerHints = page.getByText(/Correct answer/)
  }

  player(name: string): Locator {
    return this.page.getByText(`Player: ${name}`)
  }

  /** The line for the question whose text contains `questionText`. */
  item(questionText: string): Locator {
    return this.page.getByRole('listitem').filter({ hasText: questionText })
  }

  markedCorrect(questionText: string): Locator {
    return this.item(questionText).getByText('Correct', { exact: true })
  }

  markedWrong(questionText: string): Locator {
    return this.item(questionText).getByText('Wrong', { exact: true })
  }

  yourAnswer(questionText: string, answer: string): Locator {
    return this.item(questionText).getByText(`Your answer: ${answer}`)
  }
}

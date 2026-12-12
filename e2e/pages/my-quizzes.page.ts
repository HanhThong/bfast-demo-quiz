import type { Locator, Page } from '@playwright/test'
import { QuizRow } from '../components/quiz-row.ts'

/** A teacher's own quizzes, newest first. */
export class MyQuizzesPage {
  private readonly page: Page
  readonly heading: Locator
  readonly emptyMessage: Locator
  readonly createQuizButton: Locator

  constructor(page: Page) {
    this.page = page
    this.heading = page.getByRole('heading', { name: 'My quizzes' })
    this.emptyMessage = page.getByText('You have no quizzes yet')
    this.createQuizButton = page.getByRole('button', { name: 'Create quiz' })
  }

  row(title: string): QuizRow {
    return new QuizRow(this.page.getByRole('listitem', { name: title }))
  }

  async createQuiz(): Promise<void> {
    await this.createQuizButton.click()
  }
}

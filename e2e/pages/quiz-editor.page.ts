import type { Locator, Page } from '@playwright/test'
import { EditorQuestion, type QuestionDraft } from '../components/editor-question.ts'

/** The quiz editor, for a new quiz or an existing one. */
export class QuizEditorPage {
  private readonly page: Page
  readonly newQuizHeading: Locator
  readonly titleInput: Locator
  readonly addQuestionButton: Locator
  readonly saveButton: Locator

  constructor(page: Page) {
    this.page = page
    this.newQuizHeading = page.getByRole('heading', { name: 'New quiz' })
    this.titleInput = page.getByLabel('Title')
    this.addQuestionButton = page.getByRole('button', { name: 'Add question' })
    this.saveButton = page.getByRole('button', { name: 'Save quiz' })
  }

  /** `number` counts from 1. */
  question(number: number): EditorQuestion {
    return new EditorQuestion(this.page, number)
  }

  /** Fills the title and every question, adding questions after the first one the editor starts with. */
  async write(title: string, questions: QuestionDraft[]): Promise<void> {
    await this.titleInput.fill(title)
    for (const [index, draft] of questions.entries()) {
      if (index > 0) await this.addQuestionButton.click()
      await this.question(index + 1).fill(draft)
    }
  }

  async save(): Promise<void> {
    await this.saveButton.click()
  }
}

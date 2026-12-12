import type { Locator, Page } from '@playwright/test'

export type QuestionDraft = { text: string; answers: string[]; correct: number[] }

/** One question in the quiz editor: its text with the formatting toolbar, its answers, and its image. */
export class EditorQuestion {
  private readonly page: Page
  readonly root: Locator
  readonly text: Locator
  readonly addAnswerButton: Locator
  readonly toolbar: Locator
  readonly boldButton: Locator
  readonly italicButton: Locator
  readonly underlineButton: Locator
  readonly textSize: Locator
  readonly addImageButton: Locator
  readonly changeImageButton: Locator
  readonly removeImageButton: Locator
  readonly image: Locator

  /** `number` counts from 1. */
  constructor(page: Page, number: number) {
    this.page = page
    this.root = page.getByRole('group', { name: `Question ${number}`, exact: true })
    this.text = this.root.getByRole('textbox', { name: 'Question text' })
    this.addAnswerButton = this.root.getByRole('button', { name: 'Add answer' })
    this.toolbar = this.root.getByRole('toolbar', { name: `Formatting for question ${number}` })
    this.boldButton = this.toolbar.getByRole('button', { name: 'Bold' })
    this.italicButton = this.toolbar.getByRole('button', { name: 'Italic' })
    this.underlineButton = this.toolbar.getByRole('button', { name: 'Underline' })
    this.textSize = this.toolbar.getByRole('combobox', { name: 'Text size' })
    this.addImageButton = this.root.getByRole('button', { name: 'Add image' })
    this.changeImageButton = this.root.getByRole('button', { name: 'Change image' })
    this.removeImageButton = this.root.getByRole('button', { name: 'Remove image' })
    this.image = this.root.getByRole('img', { name: `Image for question ${number}` })
  }

  /** `number` counts from 1. */
  answer(number: number): Locator {
    return this.root.getByRole('textbox', { name: `Answer ${number}`, exact: true })
  }

  correctToggle(number: number): Locator {
    return this.root.getByRole('checkbox', { name: `Answer ${number} correct` })
  }

  /** A new question has two answer boxes; more are added as `answers` needs them. `correct` counts from 1. */
  async fill({ text, answers, correct }: QuestionDraft): Promise<void> {
    await this.text.fill(text)
    for (let shown = 2; shown < answers.length; shown++) await this.addAnswerButton.click()
    for (const [index, answer] of answers.entries()) await this.answer(index + 1).fill(answer)
    for (const number of correct) await this.correctToggle(number).check()
  }

  /** Selects the first occurrence of `words` in the question text, as a drag over them would. */
  async selectWords(words: string): Promise<void> {
    await this.text.evaluate((root, wanted) => {
      ;(root as HTMLElement).focus()
      const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
      for (let node = walker.nextNode(); node !== null; node = walker.nextNode()) {
        const offset = (node.nodeValue ?? '').indexOf(wanted)
        if (offset < 0) continue
        const range = document.createRange()
        range.setStart(node, offset)
        range.setEnd(node, offset + wanted.length)
        const selection = window.getSelection()!
        selection.removeAllRanges()
        selection.addRange(range)
        return
      }
      throw new Error(`"${wanted}" is not in the editor`)
    }, words)
  }

  async addImage(file: string): Promise<void> {
    const chooser = this.page.waitForEvent('filechooser')
    await this.addImageButton.click()
    await (await chooser).setFiles(file)
  }
}

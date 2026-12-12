import type { Locator, Page } from '@playwright/test'

/** The bar on top of every screen: the way to My quizzes, who is signed in, and Sign out. */
export class AppHeader {
  readonly banner: Locator
  readonly myQuizzesButton: Locator
  readonly signOutButton: Locator

  constructor(page: Page) {
    this.banner = page.getByRole('banner')
    this.myQuizzesButton = page.getByRole('button', { name: 'My quizzes' })
    this.signOutButton = page.getByRole('button', { name: 'Sign out' })
  }

  userName(name: string): Locator {
    return this.banner.getByText(name)
  }

  async openMyQuizzes(): Promise<void> {
    await this.myQuizzesButton.click()
  }

  async signOut(): Promise<void> {
    await this.signOutButton.click()
  }
}

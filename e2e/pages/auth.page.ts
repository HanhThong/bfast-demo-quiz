import type { Locator, Page } from '@playwright/test'

export type SignUpForm = { displayName: string; email: string; password: string; confirmPassword?: string }

/** The Sign in / Sign up page, which My quizzes shows to someone who is not signed in. */
export class AuthPage {
  readonly signInTab: Locator
  readonly signUpTab: Locator
  /** The Sign in tab, only while it is the one shown. */
  readonly signInTabSelected: Locator
  readonly displayNameInput: Locator
  readonly emailInput: Locator
  readonly passwordInput: Locator
  readonly confirmPasswordInput: Locator
  readonly signInButton: Locator
  readonly signUpButton: Locator
  readonly passwordTooShortMessage: Locator
  readonly passwordsDifferMessage: Locator
  readonly wrongCredentialsMessage: Locator

  constructor(page: Page) {
    this.signInTab = page.getByRole('tab', { name: 'Sign in' })
    this.signUpTab = page.getByRole('tab', { name: 'Sign up' })
    this.signInTabSelected = page.getByRole('tab', { name: 'Sign in', selected: true })
    this.displayNameInput = page.getByLabel('Display name')
    this.emailInput = page.getByLabel('Email')
    this.passwordInput = page.getByLabel('Password', { exact: true })
    this.confirmPasswordInput = page.getByLabel('Confirm password')
    this.signInButton = page.getByRole('button', { name: 'Sign in' })
    this.signUpButton = page.getByRole('button', { name: 'Sign up' })
    this.passwordTooShortMessage = page.getByText('The password needs at least 8 characters')
    this.passwordsDifferMessage = page.getByText('The two passwords are different')
    this.wrongCredentialsMessage = page.getByText('Wrong email or password', { exact: true })
  }

  /** The confirmation repeats the password unless the form says otherwise. */
  async signUp({ displayName, email, password, confirmPassword = password }: SignUpForm): Promise<void> {
    await this.signUpTab.click()
    await this.displayNameInput.fill(displayName)
    await this.emailInput.fill(email)
    await this.passwordInput.fill(password)
    await this.confirmPasswordInput.fill(confirmPassword)
    await this.signUpButton.click()
  }

  async signIn(email: string, password: string): Promise<void> {
    await this.emailInput.fill(email)
    await this.passwordInput.fill(password)
    await this.signInButton.click()
  }
}

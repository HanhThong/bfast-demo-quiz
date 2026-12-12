import type { Page } from '@playwright/test'
import { AppHeader } from '../components/app-header.ts'
import type { Session } from '../data/quiz-data.ts'
import { AuthPage } from './auth.page.ts'
import { HomePage } from './home.page.ts'
import { MyQuizzesPage } from './my-quizzes.page.ts'
import { PlayPage } from './play.page.ts'
import { QuizEditorPage } from './quiz-editor.page.ts'
import { ResultPage } from './result.page.ts'
import { TakersPage } from './takers.page.ts'

/**
 * The web app in one browser tab, as page objects: one per screen, and the header every screen shares. A test
 * that needs a second player opens a second QuizApp in a browser context of its own (the openAnotherBrowser
 * fixture).
 */
export class QuizApp {
  readonly page: Page
  readonly header: AppHeader
  readonly home: HomePage
  readonly auth: AuthPage
  readonly myQuizzes: MyQuizzesPage
  readonly editor: QuizEditorPage
  readonly play: PlayPage
  readonly result: ResultPage
  readonly takers: TakersPage

  constructor(page: Page) {
    this.page = page
    this.header = new AppHeader(page)
    this.home = new HomePage(page)
    this.auth = new AuthPage(page)
    this.myQuizzes = new MyQuizzesPage(page)
    this.editor = new QuizEditorPage(page)
    this.play = new PlayPage(page)
    this.result = new ResultPage(page)
    this.takers = new TakersPage(page)
  }

  /**
   * Signs this browser in by writing the session the web restores on load (localStorage `quiz.session`), once:
   * an init script would write it again after a sign-out and a reload.
   */
  async signInAs(session: Session): Promise<void> {
    await this.page.goto('/')
    await this.page.evaluate((value) => window.localStorage.setItem('quiz.session', value), JSON.stringify(session))
    await this.page.reload()
  }

  storedSession(): Promise<string | null> {
    return this.page.evaluate(() => window.localStorage.getItem('quiz.session'))
  }

  /** The path of every request this tab sends from now on, to show that a form sent nothing. */
  recordRequests(): string[] {
    const paths: string[] = []
    this.page.on('request', (request) => paths.push(new URL(request.url()).pathname))
    return paths
  }
}

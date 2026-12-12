// Screenshots of every screen, at desktop and phone width, for reviewing the UI by eye:
//   WEB_PORT=… pnpm --dir e2e ui-tour        → e2e/ui-tour/<width>-<nn>-<screen>.png
// It makes its own data through the API, like the tests, so it runs against any stack in any state.
import { randomUUID } from 'node:crypto'
import { mkdirSync, readFileSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { chromium, type Locator, type Page } from '@playwright/test'

const web = `http://localhost:${process.env.WEB_PORT ?? '8080'}`
const api = `${web}/api`
const out = join(import.meta.dirname, '..', 'ui-tour')
const PASSWORD = 'password123'

async function callApi<T>(method: string, path: string, body?: unknown, token?: string): Promise<T> {
  const response = await fetch(`${api}${path}`, {
    method,
    headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
  })
  if (!response.ok) throw new Error(`${method} ${path}: ${response.status} ${await response.text()}`)
  return (response.status === 204 ? undefined : await response.json()) as T
}

type Session = { token: string; user: { id: string; email: string; displayName: string } }
type Quiz = { id: string; title: string; pin: string | null; questions: { id: string; options: { id: string; correct: boolean }[] }[] }

const teacher = await callApi<Session>('POST', '/auth/register', {
  email: `tour-${randomUUID().slice(0, 8)}@example.com`, password: PASSWORD, displayName: 'Ms. Carter',
})
const options = (texts: string[], correct: number[]) => texts.map((text, i) => ({ text, correct: correct.includes(i) }))
const publicQuiz = await callApi<Quiz>('POST', '/quizzes', {
  title: `Tour: world capitals ${randomUUID().slice(0, 4)}`,
  description: 'Five quick questions about capital cities.',
  visibility: 'public',
  timeLimitSeconds: 300,
  topic: 'geography',
  questions: [
    { text: 'What is the capital of Japan?', options: options(['Osaka', 'Tokyo', 'Kyoto'], [1]) },
    { text: 'Which of these cities are capitals?', options: options(['Ottawa', 'Toronto', 'Nairobi', 'Istanbul'], [0, 2]) },
    { text: 'What is the capital of Brazil?', options: options(['Brasília', 'Rio de Janeiro', 'São Paulo'], [0]) },
  ],
}, teacher.token)
await callApi('POST', '/quizzes', {
  title: 'Tour: class test', visibility: 'private', timeLimitSeconds: null, topic: 'languages',
  questions: [{ text: 'Which word is a noun?', options: options(['run', 'book', 'blue'], [1]) }],
}, teacher.token)
const upload = await fetch(`${api}/images`, {
  method: 'POST',
  headers: { 'content-type': 'image/png', authorization: `Bearer ${teacher.token}` },
  body: readFileSync(join(import.meta.dirname, '..', 'tests', 'fixtures', 'fraction-circle.png')),
})
if (upload.status !== 201) throw new Error(`POST /images: ${upload.status} ${await upload.text()}`)
const image = (await upload.json()) as { id: string }
const formattedQuiz = await callApi<Quiz>('POST', '/quizzes', {
  title: `Tour: fractions ${randomUUID().slice(0, 4)}`,
  description: 'Look at the picture, then answer.',
  visibility: 'public',
  timeLimitSeconds: null,
  topic: 'math',
  questions: [
    {
      content: {
        paragraphs: [
          { runs: [{ text: 'What fraction of the circle is ' }, { text: 'shaded', bold: true }, { text: '?' }] },
          { runs: [{ text: 'Give the answer in its ' }, { text: 'simplest', italic: true }, { text: ' form — ' }, { text: 'not', underline: true }, { text: ' as a percentage.' }] },
          { runs: [{ text: 'Hint: count the parts', size: 'small' }] },
        ],
      },
      imageId: image.id,
      options: options(['1/4', '3/4', '1/2'], [1]),
    },
    {
      content: { paragraphs: [{ runs: [{ text: 'Which is ' }, { text: 'larger', size: 'large', bold: true }, { text: '?' }] }] },
      options: options(['2/3', '3/5'], [0]),
    },
  ],
}, teacher.token)
// A second teacher with no quiz yet, for the empty dashboard.
const newcomer = await callApi<Session>('POST', '/auth/register', {
  email: `tour-${randomUUID().slice(0, 8)}@example.com`, password: PASSWORD, displayName: 'Mr. Okafor',
})
for (const [name, right] of [['Sam', true], ['Lena', false]] as const) {
  const attempt = await callApi<{ attemptId: string }>('POST', `/quizzes/${publicQuiz.id}/attempts`, { name })
  await callApi('POST', `/attempts/${attempt.attemptId}/submit`, {
    answers: publicQuiz.questions.map((q) => ({
      questionId: q.id,
      optionIds: q.options.filter((o) => o.correct === right).slice(0, 1).map((o) => o.id),
    })),
  })
}

/** Waits until `image` has really loaded: a broken one has no natural width. */
async function waitUntilLoaded(image: Locator): Promise<void> {
  await image.waitFor()
  await image.evaluate((element: HTMLImageElement) =>
    element.complete && element.naturalWidth > 0 ? undefined : new Promise((resolve, reject) => {
      element.addEventListener('load', resolve, { once: true })
      element.addEventListener('error', () => reject(new Error('image failed to load')), { once: true })
    }))
}

rmSync(out, { recursive: true, force: true })
mkdirSync(out, { recursive: true })
const browser = await chromium.launch()
let failures = 0

async function tour(width: number, height: number): Promise<void> {
  const context = await browser.newContext({ viewport: { width, height }, locale: 'en-US' })
  // The tour runs under nginx's Content-Security-Policy, which the Playwright suite bypasses for its videos:
  // anything the web needs that the policy forbids would break on a real visit, so it fails the tour.
  context.on('console', (message) => {
    if (!message.text().includes('Content Security Policy')) return
    failures += 1
    console.error(`${width} policy: ${message.text().split('\n')[0]}`)
  })
  const page = await context.newPage()
  let n = 0
  const screenshotAfter = async (name: string, step: (page: Page) => Promise<void>) => {
    n += 1
    try {
      await step(page)
      // A full-page shot of a scrolled page draws the sticky header halfway down: start at the top.
      await page.evaluate(() => window.scrollTo(0, 0))
      await page.waitForTimeout(250)
      await page.screenshot({ path: join(out, `${width}-${String(n).padStart(2, '0')}-${name}.png`), fullPage: true })
    } catch (error) {
      failures += 1
      console.error(`${width} ${name}: ${(error as Error).message.split('\n')[0]}`)
    }
  }

  await screenshotAfter('home', async (p) => {
    await p.goto(web)
    await p.getByRole('list', { name: 'Public quizzes' }).waitFor()
  })
  await screenshotAfter('home-topic', async (p) => {
    await p.getByRole('group', { name: 'Topics' }).getByRole('button', { name: /^Geography/ }).click()
    await p.getByRole('list', { name: 'Public quizzes' }).getByRole('button', { name: publicQuiz.title, exact: true }).waitFor()
    await p.getByRole('group', { name: 'Topics' }).getByRole('button', { name: /^All/ }).click()
    await p.getByRole('list', { name: 'Public quizzes' }).getByRole('button', { name: formattedQuiz.title, exact: true }).waitFor()
    await p.getByRole('group', { name: 'Topics' }).getByRole('button', { name: /^Geography/ }).click()
  })
  await screenshotAfter('home-pin-error', async (p) => {
    await p.getByRole('group', { name: 'Topics' }).getByRole('button', { name: /^All/ }).click()
    await p.getByLabel('Enter PIN').fill('000000')
    await p.getByRole('button', { name: 'Join' }).click()
    await p.getByText(/Wrong PIN|Too many wrong PINs/).waitFor()
  })
  await screenshotAfter('language-picker', async (p) => {
    await p.getByRole('button', { name: /^Language:/ }).click()
    await p.getByRole('menu', { name: 'Language' }).waitFor()
  })
  await screenshotAfter('play-name', async (p) => {
    await p.keyboard.press('Escape')
    await p.getByRole('list', { name: 'Public quizzes' }).getByRole('button', { name: publicQuiz.title, exact: true }).click()
    await p.getByLabel('Your name').waitFor()
  })
  await screenshotAfter('play-name-error', async (p) => {
    await p.getByLabel('Your name').fill('A')
    await p.getByRole('button', { name: 'Start' }).click()
    await p.getByText('The name needs 2–32 characters').waitFor()
  })
  await screenshotAfter('play-questions', async (p) => {
    await p.getByLabel('Your name').fill('Sam')
    await p.getByRole('button', { name: 'Start' }).click()
    await p.getByRole('group', { name: /^Question 1 / }).getByRole('radio', { name: 'Tokyo' }).check()
    await p.getByRole('group', { name: /^Question 2 / }).getByRole('checkbox', { name: 'Ottawa' }).check()
    await p.evaluate(() => window.scrollTo(0, 0))
  })
  await screenshotAfter('result', async (p) => {
    await p.getByRole('group', { name: /^Question 2 / }).getByRole('checkbox', { name: 'Nairobi' }).check()
    await p.getByRole('group', { name: /^Question 3 / }).getByRole('radio', { name: 'São Paulo' }).check()
    await p.getByRole('button', { name: 'Submit' }).click()
    await p.getByRole('heading', { name: 'Result' }).waitFor()
  })
  await screenshotAfter('sign-in', async (p) => {
    await p.goto(web)
    await p.getByRole('button', { name: 'My quizzes' }).click()
    await p.getByLabel('Email').waitFor()
  })
  await screenshotAfter('sign-in-error', async (p) => {
    await p.getByLabel('Email').fill(teacher.user.email)
    await p.getByLabel('Password', { exact: true }).fill('wrongpass1')
    await p.locator('form').getByRole('button', { name: 'Sign in' }).click()
    await p.getByText('Wrong email or password').waitFor()
  })
  await screenshotAfter('register-errors', async (p) => {
    await p.getByRole('tab', { name: 'Sign up' }).click()
    await p.getByLabel('Password', { exact: true }).fill('abc')
    await p.getByLabel('Confirm password').fill('abd')
    await p.locator('form').getByRole('button', { name: 'Sign up' }).click()
    await p.getByText('The password needs at least 8 characters').waitFor()
  })
  await screenshotAfter('my-quizzes', async (p) => {
    await p.getByRole('tab', { name: 'Sign in' }).click()
    await p.getByLabel('Email').fill(teacher.user.email)
    await p.getByLabel('Password', { exact: true }).fill(PASSWORD)
    await p.locator('form').getByRole('button', { name: 'Sign in' }).click()
    await p.getByRole('heading', { name: 'My quizzes' }).waitFor()
  })
  await screenshotAfter('takers', async (p) => {
    await p.getByRole('listitem').filter({ hasText: publicQuiz.title }).getByRole('button', { name: 'Takers' }).click()
    await p.getByRole('table').waitFor()
  })
  await screenshotAfter('editor-new', async (p) => {
    await p.getByRole('button', { name: 'Back' }).click()
    await p.getByRole('button', { name: 'Create quiz' }).click()
    await p.getByLabel('Title').waitFor()
  })
  await screenshotAfter('editor-errors', async (p) => {
    await p.getByRole('button', { name: 'Save quiz' }).click()
    await p.waitForTimeout(300)
  })
  await screenshotAfter('editor-edit', async (p) => {
    await p.getByRole('button', { name: 'Back' }).click()
    await p.getByRole('listitem').filter({ hasText: publicQuiz.title }).getByRole('button', { name: 'Edit' }).click()
    await p.getByLabel('Title').waitFor()
  })
  await screenshotAfter('delete-confirm', async (p) => {
    await p.getByRole('button', { name: 'Back' }).click()
    await p.getByRole('listitem').filter({ hasText: 'Tour: class test' }).getByRole('button', { name: 'Delete' }).click()
    await p.getByRole('alertdialog').waitFor()
  })
  await screenshotAfter('editor-formatted', async (p) => {
    await p.getByRole('alertdialog').getByRole('button', { name: 'Cancel' }).click()
    await p.getByRole('listitem', { name: formattedQuiz.title }).getByRole('button', { name: 'Edit' }).click()
    const first = p.getByRole('group', { name: 'Question 1', exact: true })
    await waitUntilLoaded(first.getByRole('img', { name: 'Image for question 1' }))
    // The caret in the bold word: the toolbar shows Bold pressed.
    await first.getByRole('textbox', { name: 'Question text' }).locator('b').first().click()
  })
  await screenshotAfter('play-formatted', async (p) => {
    await p.goto(web)
    await p.getByRole('list', { name: 'Public quizzes' }).getByRole('button', { name: formattedQuiz.title, exact: true }).click()
    await waitUntilLoaded(p.getByRole('group', { name: /^Question 1 / }).getByRole('img', { name: 'Image for question 1' }))
  })
  await screenshotAfter('result-formatted', async (p) => {
    await p.getByRole('group', { name: /^Question 1 / }).getByRole('radio', { name: '3/4' }).check()
    await p.getByRole('group', { name: /^Question 2 / }).getByRole('radio', { name: '3/5' }).check()
    await p.getByRole('button', { name: 'Submit' }).click()
    await p.getByRole('heading', { name: 'Result' }).waitFor()
    await waitUntilLoaded(p.getByRole('img', { name: 'Image for question 1' }))
  })
  await screenshotAfter('my-quizzes-empty', async (p) => {
    await p.evaluate((session) => window.localStorage.setItem('quiz.session', session), JSON.stringify(newcomer))
    await p.goto(web)
    await p.getByRole('button', { name: 'My quizzes' }).click()
    await p.getByText('You have no quizzes yet').waitFor()
  })
  await context.close()
}

await tour(1280, 800)
await tour(390, 844)
await browser.close()
console.log(`ui-tour: screenshots in ${out}${failures ? `, ${failures} step(s) failed` : ''}`)
process.exitCode = failures ? 1 : 0

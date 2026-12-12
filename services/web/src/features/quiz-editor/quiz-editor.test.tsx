import { act, fireEvent, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import { richTextFromPlain } from '@/shared/rich-text/rich-text-model.ts'
import { mockApi, requestsTo } from '@/test/api.ts'
import { LENA, OWNER_QUIZ, renderApp } from '@/test/render.tsx'
import { blankDraft, checkDraft, quizInputOf } from './editor-rules.ts'

const EDITOR = [{ name: 'home' as const }, { name: 'my-quizzes' as const }, { name: 'editor' as const, quizId: null }]

const questionGroup = (number: number) => within(screen.getByRole('group', { name: `Question ${number}` }))

describe('the draft rules (AC-2.1.1, AC-2.1.2)', () => {
  it('a blank draft needs a title and question text', () => {
    const errors = checkDraft(blankDraft())
    expect(errors?.title).toBe('TITLE_REQUIRED')
    expect(errors?.byQuestion[0]).toBe('QUESTION_TEXT_REQUIRED')
  })

  it('no question is QUIZ_EMPTY; a question with no correct answer is NO_CORRECT_OPTION', () => {
    expect(checkDraft({ ...blankDraft(), title: 'T', questions: [] })?.questions).toBe('QUIZ_EMPTY')
    const question = { key: 'q', content: richTextFromPlain('Question?'), imageId: null, options: [{ key: 'a', text: 'A', correct: false }, { key: 'b', text: 'B', correct: false }] }
    expect(checkDraft({ ...blankDraft(), title: 'T', questions: [question] })?.byQuestion[0]).toBe('NO_CORRECT_OPTION')
    expect(checkDraft({ ...blankDraft(), title: 'T', questions: [{ ...question, options: [question.options[0]!] }] })?.byQuestion[0]).toBe('OPTIONS_COUNT')
  })

  it('more than 100 questions is TOO_MANY_QUESTIONS, and the title and answers cannot be typed past their caps', async () => {
    const question = { key: 'q', content: richTextFromPlain('Question?'), imageId: null, options: [{ key: 'a', text: 'A', correct: true }, { key: 'b', text: 'B', correct: false }] }
    expect(checkDraft({ ...blankDraft(), title: 'T', questions: Array.from({ length: 100 }, () => question) })).toBeNull()
    expect(checkDraft({ ...blankDraft(), title: 'T', questions: Array.from({ length: 101 }, () => question) })?.questions).toBe('TOO_MANY_QUESTIONS')

    mockApi({})
    renderApp(undefined, { session: LENA, screens: EDITOR })
    expect(screen.getByLabelText('Title').getAttribute('maxlength')).toBe('120')
    expect(screen.getByLabelText('Description').getAttribute('maxlength')).toBe('1000')
    expect(questionGroup(1).getByLabelText('Answer 1').getAttribute('maxlength')).toBe('200')
  })

  it('a time limit is empty (none) or 10–3600 whole seconds', () => {
    const valid = { ...blankDraft(), title: 'T', questions: [{ key: 'q', content: richTextFromPlain('Question?'), imageId: null, options: [{ key: 'a', text: 'A', correct: true }, { key: 'b', text: 'B', correct: false }] }] }
    expect(checkDraft(valid)).toBeNull()
    expect(checkDraft({ ...valid, timeLimit: '30' })).toBeNull()
    expect(checkDraft({ ...valid, timeLimit: '9' })?.timeLimit).toBe('INVALID_TIME_LIMIT')
    expect(checkDraft({ ...valid, timeLimit: '3601' })?.timeLimit).toBe('INVALID_TIME_LIMIT')
    expect(checkDraft({ ...valid, timeLimit: '1.5' })?.timeLimit).toBe('INVALID_TIME_LIMIT')
    expect(quizInputOf({ ...valid, timeLimit: ' 30 ' }).timeLimitSeconds).toBe(30)
    expect(quizInputOf(valid).timeLimitSeconds).toBeNull()
  })
})

describe('the quiz editor (ST-2.1)', () => {
  it('"Save quiz" with nothing filled in says what is missing and sends nothing', async () => {
    const seen = mockApi({})
    const user = userEvent.setup()
    renderApp(undefined, { session: LENA, screens: EDITOR })

    await user.click(screen.getByRole('button', { name: 'Save quiz' }))

    expect(screen.getByText('The quiz needs a title')).toBeTruthy()
    expect(screen.getByText('Question 1 has no text')).toBeTruthy()
    expect(requestsTo(seen, 'POST', '/api/quizzes')).toHaveLength(0)
  })

  it('a question with no correct answer names its number; removing every question says QUIZ_EMPTY', async () => {
    const seen = mockApi({})
    const user = userEvent.setup()
    renderApp(undefined, { session: LENA, screens: EDITOR })

    await user.type(screen.getByLabelText('Title'), 'Quick check')
    await user.type(questionGroup(1).getByLabelText('Question text'), 'Two plus two?')
    await user.type(questionGroup(1).getByRole('textbox', { name: 'Answer 1' }), '3')
    await user.type(questionGroup(1).getByRole('textbox', { name: 'Answer 2' }), '4')
    await user.click(screen.getByRole('button', { name: 'Save quiz' }))
    expect(screen.getByText('Question 1 needs at least one correct answer')).toBeTruthy()

    await user.click(screen.getByRole('button', { name: 'Remove question 1' }))
    await user.click(screen.getByRole('button', { name: 'Save quiz' }))
    expect(screen.getByText('The quiz needs at least one question')).toBeTruthy()
    expect(requestsTo(seen, 'POST', '/api/quizzes')).toHaveLength(0)
  })

  it('an answer can be added up to 6 and removed down to 2', async () => {
    mockApi({})
    const user = userEvent.setup()
    renderApp(undefined, { session: LENA, screens: EDITOR })

    const add = questionGroup(1).getByRole('button', { name: 'Add answer' }) as HTMLButtonElement
    expect((questionGroup(1).getByRole('button', { name: 'Remove answer 1' }) as HTMLButtonElement).disabled).toBe(true)
    for (let i = 0; i < 4; i++) await user.click(add)
    expect(questionGroup(1).getAllByRole('textbox', { name: /^Answer \d$/ })).toHaveLength(6)
    expect(add.disabled).toBe(true)
    await user.click(questionGroup(1).getByRole('button', { name: 'Remove answer 6' }))
    expect(questionGroup(1).getAllByRole('textbox', { name: /^Answer \d$/ })).toHaveLength(5)
  })

  it('TC-2.1.3.1 two correct answers are saved as such, with the time limit, then back to "My quizzes"', async () => {
    const seen = mockApi({
      'POST /api/quizzes': { status: 201, body: OWNER_QUIZ },
      'GET /api/quizzes/mine': { status: 200, body: [] },
    })
    const user = userEvent.setup()
    renderApp(undefined, { session: LENA, screens: EDITOR })

    await user.type(screen.getByLabelText('Title'), ' Cities ')
    await user.type(screen.getByLabelText('Time limit (seconds)'), '30')
    expect((screen.getByLabelText('Topic') as HTMLSelectElement).value).toBe('general')
    await user.selectOptions(screen.getByLabelText('Topic'), 'Geography')
    await user.type(questionGroup(1).getByLabelText('Question text'), 'Which cities are in Europe?')
    await user.click(questionGroup(1).getByRole('button', { name: 'Add answer' }))
    await user.type(questionGroup(1).getByRole('textbox', { name: 'Answer 1' }), 'Paris')
    await user.type(questionGroup(1).getByRole('textbox', { name: 'Answer 2' }), 'Lima')
    await user.type(questionGroup(1).getByRole('textbox', { name: 'Answer 3' }), 'Rome')
    await user.click(questionGroup(1).getByRole('checkbox', { name: 'Answer 1 correct' }))
    await user.click(questionGroup(1).getByRole('checkbox', { name: 'Answer 3 correct' }))
    expect(questionGroup(1).getByText('Several correct answers: players get checkboxes')).toBeTruthy()
    await user.click(screen.getByRole('button', { name: 'Save quiz' }))

    expect(await screen.findByRole('heading', { name: 'My quizzes' })).toBeTruthy()
    expect(requestsTo(seen, 'POST', '/api/quizzes')[0]?.body).toEqual({
      title: 'Cities',
      description: '',
      timeLimitSeconds: 30,
      topic: 'geography',
      questions: [
        {
          content: { paragraphs: [{ runs: [{ text: 'Which cities are in Europe?' }] }] },
          imageId: null,
          options: [
            { text: 'Paris', correct: true },
            { text: 'Lima', correct: false },
            { text: 'Rome', correct: true },
          ],
        },
      ],
    })
  })

  it('an error the API answers is shown in words, with the question it names', async () => {
    mockApi({ 'POST /api/quizzes': { status: 400, body: { code: 'OPTIONS_COUNT', question: 2 } } })
    const user = userEvent.setup()
    renderApp(undefined, { session: LENA, screens: EDITOR })

    await user.type(screen.getByLabelText('Title'), 'T')
    await user.type(questionGroup(1).getByLabelText('Question text'), 'Question?')
    await user.type(questionGroup(1).getByRole('textbox', { name: 'Answer 1' }), 'A')
    await user.type(questionGroup(1).getByRole('textbox', { name: 'Answer 2' }), 'B')
    await user.click(questionGroup(1).getByRole('checkbox', { name: 'Answer 1 correct' }))
    await user.click(screen.getByRole('button', { name: 'Save quiz' }))

    expect(await screen.findByText('Question 2 needs 2–6 answers')).toBeTruthy()
  })

  it('"Edit" loads the quiz with its correct answers ticked, and saves it with PUT', async () => {
    const seen = mockApi({
      'GET /api/quizzes/:id': { status: 200, body: OWNER_QUIZ },
      'PUT /api/quizzes/:id': { status: 200, body: OWNER_QUIZ },
      'GET /api/quizzes/mine': { status: 200, body: [] },
    })
    const user = userEvent.setup()
    renderApp(undefined, { session: LENA, screens: [{ name: 'home' }, { name: 'my-quizzes' }, { name: 'editor', quizId: 'm-2' }] })

    expect(await screen.findByRole('heading', { name: 'Edit quiz' })).toBeTruthy()
    expect((screen.getByLabelText('Title') as HTMLInputElement).value).toBe('Chapter 1 review')
    expect((questionGroup(1).getByRole('checkbox', { name: 'Answer 2 correct' }) as HTMLInputElement).checked).toBe(true)
    await user.clear(screen.getByLabelText('Title'))
    await user.type(screen.getByLabelText('Title'), 'Chapter 2 review')
    await user.click(screen.getByRole('button', { name: 'Save quiz' }))

    expect(await screen.findByRole('heading', { name: 'My quizzes' })).toBeTruthy()
    expect(requestsTo(seen, 'PUT', '/api/quizzes/m-2')[0]?.body).toMatchObject({ title: 'Chapter 2 review' })
  })
})

describe('formatted questions with an image (ST-2.7)', () => {
  const FORMATTED_QUIZ = {
    ...OWNER_QUIZ,
    questions: [
      {
        ...OWNER_QUIZ.questions[0]!,
        text: 'Two plus two?',
        content: { paragraphs: [{ runs: [{ text: 'Two ' }, { text: 'plus', bold: true as const }, { text: ' two?', size: 'large' as const }] }] },
        imageId: 'img-old',
      },
    ],
  }

  /** Question 1's text is left to the test. */
  async function fillQuiz(user: ReturnType<typeof userEvent.setup>) {
    await user.type(screen.getByLabelText('Title'), 'Formatted')
    await user.type(questionGroup(1).getByRole('textbox', { name: 'Answer 1' }), 'A')
    await user.type(questionGroup(1).getByRole('textbox', { name: 'Answer 2' }), 'B')
    await user.click(questionGroup(1).getByRole('checkbox', { name: 'Answer 1 correct' }))
  }

  const pngFile = (bytes = 64) => new File([new Uint8Array(bytes).fill(7)], 'circle.png', { type: 'image/png' })
  const fileInput = () => screen.getByRole('group', { name: 'Question 1' }).querySelector<HTMLInputElement>('input[type="file"]')!

  it('the question text is a multi-line textbox under a toolbar: Bold, Italic, Underline and Text size', () => {
    mockApi({})
    renderApp(undefined, { session: LENA, screens: EDITOR })

    const textbox = questionGroup(1).getByRole('textbox', { name: 'Question text' })
    expect(textbox.getAttribute('aria-multiline')).toBe('true')
    expect(textbox.getAttribute('contenteditable')).toBe('true')
    const toolbar = within(questionGroup(1).getByRole('toolbar', { name: 'Formatting for question 1' }))
    for (const name of ['Bold', 'Italic', 'Underline']) expect(toolbar.getByRole('button', { name }).getAttribute('aria-pressed')).toBe('false')
    const size = toolbar.getByRole('combobox', { name: 'Text size' }) as HTMLSelectElement
    expect([...size.options].map((option) => option.text)).toEqual(['Small', 'Normal', 'Large', 'Extra large'])
    expect(size.value).toBe('normal')
    expect(questionGroup(1).getByRole('button', { name: 'Add image' })).toBeTruthy()
  })

  it('what the toolbar leaves in the editable is sent as content: bold, italic, underline and sizes, and nothing else', async () => {
    const seen = mockApi({ 'POST /api/quizzes': { status: 201, body: OWNER_QUIZ }, 'GET /api/quizzes/mine': { status: 200, body: [] } })
    const user = userEvent.setup()
    renderApp(undefined, { session: LENA, screens: EDITOR })
    await fillQuiz(user)

    // What execCommand writes in a browser (jsdom has none), plus junk a browser might have let in.
    const editable = questionGroup(1).getByRole('textbox', { name: 'Question text' })
    editable.innerHTML = 'Pick <b>one</b>, <i>two</i> or <u>three</u><div><font size="5">big words</font> <a href="javascript:alert(1)" style="color:red">here</a><img src="x"></div>'
    fireEvent.input(editable)
    await user.click(screen.getByRole('button', { name: 'Save quiz' }))

    expect(await screen.findByRole('heading', { name: 'My quizzes' })).toBeTruthy()
    expect(requestsTo(seen, 'POST', '/api/quizzes')[0]?.body).toMatchObject({
      questions: [
        {
          content: {
            paragraphs: [
              { runs: [{ text: 'Pick ' }, { text: 'one', bold: true }, { text: ', ' }, { text: 'two', italic: true }, { text: ' or ' }, { text: 'three', underline: true }] },
              { runs: [{ text: 'big words', size: 'large' }, { text: ' here' }] },
            ],
          },
          imageId: null,
        },
      ],
    })
  })

  it('the toolbar shows the marks where the caret is', async () => {
    mockApi({})
    renderApp(undefined, { session: LENA, screens: EDITOR })

    const editable = questionGroup(1).getByRole('textbox', { name: 'Question text' })
    editable.innerHTML = 'a <font size="6"><b>big</b></font>'
    const range = document.createRange()
    range.setStart(editable.querySelector('b')!.firstChild!, 1)
    act(() => {
      window.getSelection()!.removeAllRanges()
      window.getSelection()!.addRange(range)
      document.dispatchEvent(new Event('selectionchange'))
    })

    const toolbar = within(questionGroup(1).getByRole('toolbar'))
    expect(toolbar.getByRole('button', { name: 'Bold' }).getAttribute('aria-pressed')).toBe('true')
    expect(toolbar.getByRole('button', { name: 'Italic' }).getAttribute('aria-pressed')).toBe('false')
    expect((toolbar.getByRole('combobox', { name: 'Text size' }) as HTMLSelectElement).value).toBe('xlarge')
  })

  it('a paste is taken as plain text: the browser is never left to insert the HTML', () => {
    mockApi({})
    renderApp(undefined, { session: LENA, screens: EDITOR })

    const editable = questionGroup(1).getByRole('textbox', { name: 'Question text' })
    const getData = vi.fn((type: string) => (type === 'text/plain' ? 'plain' : '<b>rich</b>'))
    const handled = fireEvent.paste(editable, { clipboardData: { getData } })
    expect(handled).toBe(false)
    expect(getData).toHaveBeenCalledWith('text/plain')
    expect(getData).not.toHaveBeenCalledWith('text/html')
  })

  it('"Edit" loads the formatted text and the image, and saves them back unchanged', async () => {
    const seen = mockApi({
      'GET /api/quizzes/:id': { status: 200, body: FORMATTED_QUIZ },
      'PUT /api/quizzes/:id': { status: 200, body: FORMATTED_QUIZ },
      'GET /api/quizzes/mine': { status: 200, body: [] },
    })
    const user = userEvent.setup()
    renderApp(undefined, { session: LENA, screens: [{ name: 'home' }, { name: 'my-quizzes' }, { name: 'editor', quizId: 'm-2' }] })

    const editable = await screen.findByRole('textbox', { name: 'Question text' })
    expect(editable.textContent).toBe('Two plus two?')
    expect(editable.querySelector('b')?.textContent).toBe('plus')
    expect(editable.querySelector('font[size="5"]')?.textContent).toBe(' two?')
    expect(questionGroup(1).getByRole('img', { name: 'Image for question 1' }).getAttribute('src')).toBe('/api/images/img-old')
    await user.click(screen.getByRole('button', { name: 'Save quiz' }))

    expect(await screen.findByRole('heading', { name: 'My quizzes' })).toBeTruthy()
    expect(requestsTo(seen, 'PUT', '/api/quizzes/m-2')[0]?.body).toMatchObject({
      questions: [{ content: FORMATTED_QUIZ.questions[0]!.content, imageId: 'img-old' }],
    })
  })

  it('a file that is not PNG, JPEG, WebP or GIF, or is over 2 MB, is refused under the question and never sent', async () => {
    const seen = mockApi({})
    const user = userEvent.setup({ applyAccept: false })
    renderApp(undefined, { session: LENA, screens: EDITOR })

    await user.upload(fileInput(), new File(['<svg/>'], 'drawing.svg', { type: 'image/svg+xml' }))
    expect(questionGroup(1).getByText('The image must be a PNG, JPEG, WebP or GIF file')).toBeTruthy()

    await user.upload(fileInput(), pngFile(2 * 1024 * 1024 + 1))
    expect(questionGroup(1).getByText('The image is larger than 2 MB')).toBeTruthy()
    expect(requestsTo(seen, 'POST', '/api/images')).toHaveLength(0)
    expect(questionGroup(1).queryByRole('img')).toBeNull()
  })

  it('an image is uploaded as its bytes with its type and the token, previewed, then saved as imageId; "Remove image" drops it', async () => {
    const seen = mockApi({
      'POST /api/images': { status: 201, body: { id: 'img-1' } },
      'POST /api/quizzes': { status: 201, body: OWNER_QUIZ },
      'GET /api/quizzes/mine': { status: 200, body: [] },
    })
    const user = userEvent.setup()
    renderApp(undefined, { session: LENA, screens: EDITOR })
    await fillQuiz(user)
    await user.type(questionGroup(1).getByRole('textbox', { name: 'Question text' }), 'Which part is shaded?')

    await user.click(questionGroup(1).getByRole('button', { name: 'Add image' }))
    await user.upload(fileInput(), pngFile(64))

    const preview = await within(screen.getByRole('group', { name: 'Question 1' })).findByRole('img', { name: 'Image for question 1' })
    expect(preview.getAttribute('src')).toBe('/api/images/img-1')
    const upload = requestsTo(seen, 'POST', '/api/images')
    expect(upload).toHaveLength(1)
    expect(upload[0]?.contentType).toBe('image/png')
    expect(upload[0]?.authorization).toBe(`Bearer ${LENA.token}`)
    expect(upload[0]?.body).toEqual(new Uint8Array(64).fill(7))
    expect(questionGroup(1).getByRole('button', { name: 'Change image' })).toBeTruthy()

    await user.click(screen.getByRole('button', { name: 'Save quiz' }))
    expect(await screen.findByRole('heading', { name: 'My quizzes' })).toBeTruthy()
    expect(requestsTo(seen, 'POST', '/api/quizzes')[0]?.body).toMatchObject({
      questions: [{ content: { paragraphs: [{ runs: [{ text: 'Which part is shaded?' }] }] }, imageId: 'img-1' }],
    })
  })

  it('"Remove image" takes the image off; an upload the API refuses keeps the question as it was', async () => {
    mockApi({
      'GET /api/quizzes/:id': { status: 200, body: FORMATTED_QUIZ },
      'POST /api/images': { status: 400, body: { code: 'IMAGE_INVALID' } },
    })
    const user = userEvent.setup()
    renderApp(undefined, { session: LENA, screens: [{ name: 'home' }, { name: 'my-quizzes' }, { name: 'editor', quizId: 'm-2' }] })

    await screen.findByRole('img', { name: 'Image for question 1' })
    await user.upload(fileInput(), pngFile())
    expect(await questionGroup(1).findByText('The image must be a PNG, JPEG, WebP or GIF file')).toBeTruthy()
    expect(questionGroup(1).getByRole('img', { name: 'Image for question 1' }).getAttribute('src')).toBe('/api/images/img-old')

    await user.click(questionGroup(1).getByRole('button', { name: 'Remove image' }))
    expect(questionGroup(1).queryByRole('img')).toBeNull()
    expect(questionGroup(1).getByRole('button', { name: 'Add image' })).toBeTruthy()
  })

  it('a question over 20 lines is QUESTION_TOO_LONG before anything is sent', async () => {
    const seen = mockApi({})
    const user = userEvent.setup()
    renderApp(undefined, { session: LENA, screens: EDITOR })
    await fillQuiz(user)

    const editable = questionGroup(1).getByRole('textbox', { name: 'Question text' })
    editable.replaceChildren(...Array.from({ length: 21 }, (_, i) => Object.assign(document.createElement('div'), { textContent: `line ${i}` })))
    fireEvent.input(editable)
    await user.click(screen.getByRole('button', { name: 'Save quiz' }))

    expect(screen.getByText('Question 1 is too long: at most 20 lines and 2000 characters')).toBeTruthy()
    expect(requestsTo(seen, 'POST', '/api/quizzes')).toHaveLength(0)
  })
})

import type { PublicQuizPage, QuizSummary } from '@/features/home/home-types.ts'
import type { MyQuiz } from '@/features/my-quizzes/my-quizzes-types.ts'
import type { Attempt, PlayQuiz, QuizPreview, Result } from '@/features/play/play-types.ts'
import type { OwnerQuiz } from '@/features/quiz-editor/quiz-editor-types.ts'
import type { Taker } from '@/features/takers/takers-types.ts'
import { richTextFromPlain } from '@/shared/rich-text/rich-text-model.ts'
import { TOPICS } from '@/shared/types.ts'
import type { Session } from '@/shared/types.ts'

/** As the API answers a plain question: `text` and `content` say the same thing. */
export function plainQuestion(text: string) {
  return { text, content: richTextFromPlain(text), imageId: null }
}

/** A week by default, as the API's tokens are. */
export function fakeToken(expiresInSeconds = 7 * 24 * 3600): string {
  const encode = (value: object) => btoa(JSON.stringify(value)).replace(/=+$/, '').replace(/\+/g, '-').replace(/\//g, '_')
  return `${encode({ alg: 'HS256', typ: 'JWT' })}.${encode({ sub: 'u-lena', exp: Math.floor(Date.now() / 1000) + expiresInSeconds })}.signature`
}

export const LENA: Session = { token: fakeToken(), user: { id: 'u-lena', email: 'lena@example.com', displayName: 'Lena' } }

export const PUBLIC_QUIZZES: QuizSummary[] = [
  { id: 'q-1', title: 'Capital cities', description: 'Asia and Europe', questionCount: 5, timeLimitSeconds: null, topic: 'geography', ownerName: 'Ms. Carter', coverImageId: 'img-1' },
  { id: 'q-2', title: 'Grade 3 multiplication', description: '', questionCount: 3, timeLimitSeconds: 90, topic: 'math', ownerName: 'Ms. Carter', coverImageId: null },
]

export function publicPage(items: QuizSummary[] = [], { page = 1, pageSize = 12, total = items.length }: Partial<Pick<PublicQuizPage, 'page' | 'pageSize' | 'total'>> = {}): PublicQuizPage {
  return { items, total, page, pageSize, topics: TOPICS.map((topic) => ({ topic, count: items.filter((item) => item.topic === topic).length })) }
}

/** Three questions; the second has two correct answers, so the player gets checkboxes. */
export const PLAY_QUIZ: PlayQuiz = {
  id: 'q-1',
  title: 'Capital cities',
  description: 'Asia and Europe',
  timeLimitSeconds: null,
  topic: 'general',
  questions: [
    { id: 'qs-1', ...plainQuestion('Capital of Japan?'), multiple: false, options: [{ id: 'o-11', text: 'Tokyo' }, { id: 'o-12', text: 'Osaka' }] },
    {
      id: 'qs-2',
      ...plainQuestion('Which cities are in Europe?'),
      multiple: true,
      options: [
        { id: 'o-21', text: 'Paris' },
        { id: 'o-22', text: 'Lima' },
        { id: 'o-23', text: 'Rome' },
      ],
    },
    { id: 'qs-3', ...plainQuestion('Capital of France?'), multiple: false, options: [{ id: 'o-31', text: 'Lyon' }, { id: 'o-32', text: 'Paris' }] },
  ],
}

/** What `GET /quizzes/:id` answers a player for `quiz`: no questions, only their counts and the cover. */
export function previewOf(quiz: PlayQuiz): QuizPreview {
  const { questions, ...rest } = quiz
  return {
    ...rest,
    questionCount: questions.length,
    multipleCount: questions.filter((question) => question.multiple).length,
    coverImageId: questions.find((question) => question.imageId !== null)?.imageId ?? null,
  }
}

export function attemptOf(quiz: PlayQuiz = PLAY_QUIZ, overrides: Partial<Attempt> = {}): Attempt {
  return { attemptId: 'a-1', name: 'Sam', isGuest: true, deadline: null, quiz, ...overrides }
}

/** Sam's result on PLAY_QUIZ: 1 and 3 right, 2 wrong (only Paris chosen). */
export const RESULT_2_OF_3: Result = {
  attemptId: 'a-1',
  name: 'Sam',
  score: 2,
  total: 3,
  timedOut: false,
  questions: [
    { questionId: 'qs-1', correct: true, chosenOptionIds: ['o-11'] },
    { questionId: 'qs-2', correct: false, chosenOptionIds: ['o-21'] },
    { questionId: 'qs-3', correct: true, chosenOptionIds: ['o-32'] },
  ],
}

export const MY_QUIZZES: MyQuiz[] = [
  { id: 'm-1', title: '15-minute check', visibility: 'private', pin: '482913', questionCount: 3, timeLimitSeconds: 900, topic: 'languages', submittedCount: 2, updatedAt: '2026-11-28T08:00:00Z' },
  { id: 'm-2', title: 'Chapter 1 review', visibility: 'public', pin: null, questionCount: 4, timeLimitSeconds: null, topic: 'general', submittedCount: 0, updatedAt: '2026-11-27T08:00:00Z' },
]

export const OWNER_QUIZ: OwnerQuiz = {
  id: 'm-2',
  title: 'Chapter 1 review',
  description: 'Review',
  timeLimitSeconds: null,
  topic: 'general',
  questionCount: 1,
  multipleCount: 0,
  coverImageId: null,
  visibility: 'public',
  pin: null,
  questions: [
    {
      id: 'oq-1',
      ...plainQuestion('Two plus two?'),
      multiple: false,
      options: [
        { id: 'oo-1', text: '3', correct: false },
        { id: 'oo-2', text: '4', correct: true },
      ],
    },
  ],
}

/** Sam as a guest, then Lena with an account a minute later: the API answers newest first. */
export const TAKERS: Taker[] = [
  { attemptId: 't-2', name: 'Lena', isGuest: false, score: 3, total: 3, submittedAt: '2026-11-28T09:01:00Z', durationSeconds: 65 },
  { attemptId: 't-1', name: 'Sam', isGuest: true, score: 1, total: 3, submittedAt: '2026-11-28T09:00:00Z', durationSeconds: 42 },
]

/** PLAY_QUIZ with question 1 formatted and given an image, and question 3 text that looks like HTML. */
export const FORMATTED_PLAY_QUIZ: PlayQuiz = {
  ...PLAY_QUIZ,
  questions: [
    {
      ...PLAY_QUIZ.questions[0]!,
      text: 'Capital of Japan?\nPick one.',
      content: {
        paragraphs: [
          { runs: [{ text: 'Capital of ' }, { text: 'Japan', bold: true }, { text: '?', size: 'xlarge' }] },
          { runs: [{ text: 'Pick', italic: true }, { text: ' ' }, { text: 'one', underline: true }, { text: '.' }] },
        ],
      },
      imageId: 'img-1',
    },
    PLAY_QUIZ.questions[1]!,
    { ...PLAY_QUIZ.questions[2]!, ...plainQuestion('<b>not bold</b><img src=x onerror=alert(1)>') },
  ],
}

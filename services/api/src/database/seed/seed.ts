// Every quiz has at least one question with two correct options, so the all-or-nothing scoring
// of a multiple-answer question can be tried by hand.
import { readFile } from 'node:fs/promises'
import type { DataSource } from 'typeorm'
import { hashPassword } from '../../modules/auth/crypto/password.js'
import { User } from '../../modules/auth/entities/user.entity.js'
import { Image } from '../../modules/images/entities/image.entity.js'
import { writeQuestions } from '../../modules/quizzes/domain/quiz-store.js'
import { type QuizFields } from '../../modules/quizzes/domain/quiz.types.js'
import { plainText, type Paragraph, type RichText, type Run } from '../../modules/quizzes/domain/rich-text.js'
import { Quiz } from '../../modules/quizzes/entities/quiz.entity.js'
import type { Log } from '../data-source.js'

export const SEED_USER = { email: 'teacher@example.com', password: 'password123', displayName: 'Ms. Carter' }
export const SEED_PIN = '482913'

// services/api/seed-images, from src/database/seed/ under tsx and from dist/database/seed/ once built
// (the Dockerfile's dev and runtime stages both carry it).
const SEED_IMAGES = new URL('../../../seed-images/', import.meta.url)

type SeedImage = 'fraction-circle.png' | 'books-chart.png'
type SeedQuestion = { content: RichText; image?: SeedImage; options: { text: string; correct: boolean }[] }
type SeedQuiz = Omit<QuizFields, 'questions'> & { pin?: string; questions: SeedQuestion[] }

const textRun = (text: string, marks: Omit<Run, 'text'> = {}): Run => ({ text, ...marks })
const bold = (text: string): Run => textRun(text, { bold: true })
const italic = (text: string): Run => textRun(text, { italic: true })
const underlined = (text: string): Run => textRun(text, { underline: true })

const paragraph = (...runs: (string | Run)[]): Paragraph => ({ runs: runs.map((part) => (typeof part === 'string' ? textRun(part) : part)) })

function question(text: string | Paragraph | Paragraph[], options: [string, boolean][], image?: SeedImage): SeedQuestion {
  const paragraphs = typeof text === 'string' ? [paragraph(text)] : Array.isArray(text) ? text : [text]
  return {
    content: { paragraphs },
    ...(image ? { image } : {}),
    options: options.map(([optionText, correct]) => ({ text: optionText, correct })),
  }
}

export const SEED_QUIZZES: SeedQuiz[] = [
  {
    title: 'World geography',
    topic: 'geography',
    description: 'Rivers, mountains and capital cities.',
    visibility: 'public',
    timeLimitSeconds: null,
    questions: [
      question(paragraph('What is the capital of ', bold('Australia'), '?'), [['Canberra', true], ['Sydney', false], ['Melbourne', false], ['Perth', false]]),
      question(paragraph('Which is the ', bold('highest'), ' mountain on Earth? ', italic('(Measured from sea level.)')), [['K2', false], ['Mount Everest', true], ['Kilimanjaro', false], ['Mont Blanc', false]]),
      question(paragraph('Which of these cities are ', bold('capitals'), '?'), [['Ottawa', true], ['Toronto', false], ['Nairobi', true], ['Istanbul', false]]),
      question('Which river flows through Cairo?', [['The Nile', true], ['The Amazon', false], ['The Danube', false]]),
    ],
  },
  {
    title: 'Grade 5 maths: fractions and decimals',
    topic: 'math',
    description: 'A quick review before the test.',
    visibility: 'public',
    timeLimitSeconds: 300,
    questions: [
      question(paragraph('What is ', textRun('1/2 + 1/4', { size: 'large' }), '?'), [['2/6', false], ['3/4', true], ['1/8', false], ['2/4', false]]),
      question(paragraph('Which numbers equal ', bold('0.5'), '?'), [['1/2', true], ['5/100', false], ['50/100', true], ['1/5', false]]),
      question(paragraph('What part of the circle is ', bold('shaded'), '?'), [['3/4', true], ['0.75', true], ['1/4', false], ['4/3', false]], 'fraction-circle.png'),
      question('What is 0.25 × 4?', [['1', true], ['0.1', false], ['10', false]]),
      question(
        [
          paragraph('The chart shows how many books four pupils read last month.'),
          paragraph('Which ', bold('pairs'), ' together read exactly ', bold('11'), ' books?'),
        ],
        [['Ben and Cara', true], ['Ana and Dev', true], ['Ana and Ben', false], ['Cara and Dev', false]],
        'books-chart.png',
      ),
      question(paragraph('Which number is the ', underlined('largest'), '?'), [['0.7', false], ['0.75', true], ['0.705', false], ['0.07', false]]),
    ],
  },
  {
    title: 'World history basics',
    topic: 'history',
    description: 'Dates everyone should know.',
    visibility: 'public',
    timeLimitSeconds: null,
    questions: [
      question(
        [paragraph('The Second World War began in 1939.'), paragraph(), paragraph('In which year did it ', bold('end'), '?')],
        [['1939', false], ['1945', true], ['1950', false], ['1918', false]],
      ),
      question(paragraph('Who was the ', bold('first'), ' person to walk on the Moon? ', italic('(It was July 1969.)')), [['Neil Armstrong', true], ['Yuri Gagarin', false], ['Buzz Aldrin', false]]),
      question(paragraph('Which of these were ', textRun('ancient wonders', { bold: true, size: 'large' }), ' of the world?'), [['The Great Pyramid of Giza', true], ['The Eiffel Tower', false], ['The Lighthouse of Alexandria', true], ['The Colosseum', false]]),
    ],
  },
  {
    title: '15-minute test — Class 5A',
    topic: 'languages',
    description: "Class 5A's own test. Ask Ms. Carter for the PIN.",
    visibility: 'private',
    pin: SEED_PIN,
    timeLimitSeconds: 900,
    questions: [
      question(paragraph('Which word is a ', underlined('noun'), '?'), [['run', false], ['book', true], ['pretty', false], ['quickly', false]]),
      question(paragraph('Which words are ', bold('verbs'), '? ', italic('(There is more than one.)')), [['swim', true], ['table', false], ['write', true], ['blue', false]]),
      question(
        [
          paragraph('How many words are in this sentence?'),
          paragraph(textRun('The sun rises in the east.', { size: 'xlarge' })),
          paragraph(textRun('Count every word, even the short ones.', { italic: true, size: 'small' })),
        ],
        [['5', false], ['6', true], ['7', false]],
      ),
      question(paragraph('Which punctuation mark ends a ', bold('question'), '?'), [['A full stop', false], ['A question mark', true], ['A comma', false]]),
    ],
  },
]

/** Only a database with no users, so a restart never duplicates the demo content. */
export async function seedIfEmpty(dataSource: DataSource, log: Log): Promise<boolean> {
  if ((await dataSource.manager.count(User)) > 0) return false

  const passwordHash = await hashPassword(SEED_USER.password)
  await dataSource.transaction(async (tx) => {
    const { id: ownerId } = await tx.save(User, { email: SEED_USER.email, passwordHash, displayName: SEED_USER.displayName })
    const imageIds = new Map<SeedImage, string>()
    for (const name of new Set(SEED_QUIZZES.flatMap((quiz) => quiz.questions.flatMap((seedQuestion) => seedQuestion.image ?? [])))) {
      const bytes = await readFile(new URL(name, SEED_IMAGES))
      const image = await tx.save(Image, { ownerId, contentType: 'image/png', bytes })
      imageIds.set(name, image.id)
    }
    // Oldest first, a minute apart, so "newest first" lists them in a stable order.
    const base = Date.now() - SEED_QUIZZES.length * 60_000
    for (const [index, quiz] of SEED_QUIZZES.entries()) {
      const created = new Date(base + index * 60_000)
      const saved = await tx.save(Quiz, {
        ownerId,
        title: quiz.title,
        description: quiz.description,
        visibility: quiz.visibility,
        pin: quiz.pin ?? null,
        timeLimitSeconds: quiz.timeLimitSeconds,
        topic: quiz.topic,
        createdAt: created,
        updatedAt: created,
      })
      await writeQuestions(
        tx,
        saved.id,
        quiz.questions.map(({ content, image, options }) => ({
          text: plainText(content),
          content,
          imageId: image ? imageIds.get(image)! : null,
          options,
        })),
      )
    }
  })
  log.log(`seeded an empty database: ${SEED_USER.email}, ${SEED_QUIZZES.length} quizzes`)
  return true
}

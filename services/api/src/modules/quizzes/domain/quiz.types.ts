import type { Visibility } from '../entities/quiz.entity.js'
import type { RichText } from './rich-text.js'
import type { Topic } from './topics.js'

export type { Visibility }

export type QuizFields = {
  title: string
  description: string
  visibility: Visibility
  timeLimitSeconds: number | null
  topic: Topic
  /** `text` is always the plain text of `content`; `imageId` an image the quiz's owner uploaded, or null. */
  questions: { text: string; content: RichText; imageId: string | null; options: { text: string; correct: boolean }[] }[]
}

export type FullQuiz = {
  id: string
  ownerId: string
  title: string
  description: string
  visibility: Visibility
  pin: string | null
  timeLimitSeconds: number | null
  topic: Topic
  questions: {
    id: string
    text: string
    content: RichText
    imageId: string | null
    options: { id: string; text: string; correct: boolean }[]
  }[]
}

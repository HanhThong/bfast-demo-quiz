// The shapes of docs/api.md. Change a shape there first.

// The owner's answer to `GET /quizzes/:id` is the preview anyone else gets, plus the questions.
import type { QuizPreview } from '@/features/play/play-types.ts'
import type { RichText, Topic, Visibility } from '@/shared/types.ts'

export type OptionInput = { text: string; correct: boolean }
/** Either `text` (plain) or `content` (formatted); with both, `content` wins. */
export type QuestionInput = { text?: string; content?: RichText; imageId?: string | null; options: OptionInput[] }
export type QuizInput = {
  title: string
  description?: string
  visibility?: Visibility
  /** null = no limit; otherwise 10–3600. */
  timeLimitSeconds?: number | null
  /** Default `general`. */
  topic?: Topic
  questions: QuestionInput[]
}

/** What the owner sees, and every write's answer. */
export type OwnerQuiz = QuizPreview & {
  visibility: Visibility
  pin: string | null
  questions: {
    id: string
    text: string
    content: RichText
    imageId: string | null
    multiple: boolean
    options: { id: string; text: string; correct: boolean }[]
  }[]
}

// The shapes of docs/api.md. Change a shape there first.

import type { RichText, Topic } from '@/shared/types.ts'

/** `GET /quizzes/:id` for anyone but the owner: the questions come only with an attempt. */
export type QuizPreview = {
  id: string
  title: string
  description: string
  timeLimitSeconds: number | null
  topic: Topic
  questionCount: number
  /** How many questions take several answers. */
  multipleCount: number
  coverImageId: string | null
}

/** What a player sees: no correct flags. `multiple` means checkboxes. */
export type PlayQuiz = {
  id: string
  title: string
  description: string
  timeLimitSeconds: number | null
  topic: Topic
  questions: {
    id: string
    /** The plain text of `content`: paragraphs joined by "\n". */
    text: string
    content: RichText
    /** Shown between the text and the answers: `/api/images/<imageId>`. */
    imageId: string | null
    multiple: boolean
    options: { id: string; text: string }[]
  }[]
}

export type Attempt = { attemptId: string; name: string; isGuest: boolean; deadline: string | null; quiz: PlayQuiz }

export type Answer = { questionId: string; optionIds: string[] }

export type Result = {
  attemptId: string
  name: string
  score: number
  total: number
  timedOut: boolean
  questions: { questionId: string; correct: boolean; chosenOptionIds: string[] }[]
}

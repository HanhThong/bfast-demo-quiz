// The shapes of docs/api.md. Change a shape there first.

import type { Topic, Visibility } from '@/shared/types.ts'

/** An item of `GET /quizzes/mine`. */
export type MyQuiz = {
  id: string
  title: string
  visibility: Visibility
  pin: string | null
  questionCount: number
  timeLimitSeconds: number | null
  topic: Topic
  submittedCount: number
  updatedAt: string
}

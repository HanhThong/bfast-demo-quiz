// The shapes of docs/api.md. Change a shape there first.

import type { Topic } from '@/shared/types.ts'

/** An item of `GET /quizzes`: public quizzes only, newest first. */
export type QuizSummary = {
  id: string
  title: string
  description: string
  questionCount: number
  timeLimitSeconds: number | null
  topic: Topic
  ownerName: string
  /** The image of the first question that has one: the card's preview. Null draws a cover instead. */
  coverImageId: string | null
}

/** `GET /quizzes?page=&pageSize=&topic=`: newest first. */
export type PublicQuizPage = {
  items: QuizSummary[]
  /** Public quizzes of the topic asked for, or of every topic. */
  total: number
  page: number
  pageSize: number
  /** Every topic, in TOPICS order, with how many public quizzes it has. */
  topics: { topic: Topic; count: number }[]
}

// The shapes of docs/api.md. Change a shape there first.

/** `GET /quizzes/:id/attempts`: one page, newest submission first. */
export type TakersPage = { items: Taker[]; total: number; page: number; pageSize: number }

export type Taker = {
  attemptId: string
  name: string
  isGuest: boolean
  score: number
  total: number
  submittedAt: string
  durationSeconds: number
}

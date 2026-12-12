import { quizApi } from '@/app/api.ts'
import type { Answer, Attempt, QuizPreview, Result } from './play-types.ts'

export type QuizRef = { quizId: string; joinToken: string | null }
export type StartRequest = QuizRef & { name?: string }

export const playApi = quizApi.injectEndpoints({
  endpoints: (build) => ({
    /** A private quiz needs the `joinToken` its PIN gave: in a header, since a query string is logged. */
    getPlayQuiz: build.query<QuizPreview, QuizRef>({
      query: ({ quizId, joinToken }) => ({
        url: `quizzes/${encodeURIComponent(quizId)}`,
        headers: joinToken === null ? undefined : { 'X-Join-Token': joinToken },
      }),
      providesTags: (_result, _error, { quizId }) => [{ type: 'Quiz', id: quizId }],
    }),
    /** Signed in, `name` is ignored and the account's is used. */
    startAttempt: build.mutation<Attempt, StartRequest>({
      query: ({ quizId, joinToken, name }) => ({
        url: `quizzes/${encodeURIComponent(quizId)}/attempts`,
        method: 'POST',
        body: { ...(name === undefined ? {} : { name: name.trim() }), ...(joinToken === null ? {} : { joinToken }) },
      }),
    }),
    /** The attempt id is the capability, no token needed. */
    submitAttempt: build.mutation<Result, { attemptId: string; answers: Answer[] }>({
      query: ({ attemptId, answers }) => ({ url: `attempts/${encodeURIComponent(attemptId)}/submit`, method: 'POST', body: { answers } }),
      invalidatesTags: ['MyQuizzes', 'Takers'],
    }),
  }),
})

export const { useGetPlayQuizQuery } = playApi

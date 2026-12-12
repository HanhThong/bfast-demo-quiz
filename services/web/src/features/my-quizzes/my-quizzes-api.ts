import { quizApi } from '@/app/api.ts'
import type { Visibility } from '@/shared/types.ts'
import type { MyQuiz } from './my-quizzes-types.ts'

export const myQuizzesApi = quizApi.injectEndpoints({
  endpoints: (build) => ({
    /** Newest first. */
    getMyQuizzes: build.query<MyQuiz[], void>({
      query: () => 'quizzes/mine',
      providesTags: ['MyQuizzes'],
    }),
    /** `PUT /quizzes/:id` with only the visibility: the rest of the quiz stays as it is. */
    setVisibility: build.mutation<void, { quizId: string; visibility: Visibility }>({
      query: ({ quizId, visibility }) => ({ url: `quizzes/${encodeURIComponent(quizId)}`, method: 'PUT', body: { visibility } }),
      invalidatesTags: (_result, _error, { quizId }) => ['MyQuizzes', 'PublicQuizzes', { type: 'Quiz', id: quizId }],
    }),
    deleteQuiz: build.mutation<void, string>({
      query: (quizId) => ({ url: `quizzes/${encodeURIComponent(quizId)}`, method: 'DELETE' }),
      invalidatesTags: ['MyQuizzes', 'PublicQuizzes'],
    }),
    /** The old PIN stops working. */
    changePin: build.mutation<{ pin: string }, string>({
      query: (quizId) => ({ url: `quizzes/${encodeURIComponent(quizId)}/pin`, method: 'PUT' }),
      invalidatesTags: (_result, _error, quizId) => ['MyQuizzes', { type: 'Quiz', id: quizId }],
    }),
  }),
})

export const { useGetMyQuizzesQuery, useSetVisibilityMutation, useDeleteQuizMutation, useChangePinMutation } = myQuizzesApi

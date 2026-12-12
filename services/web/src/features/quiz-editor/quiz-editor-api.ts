import { quizApi } from '@/app/api.ts'
import type { OwnerQuiz, QuizInput } from './quiz-editor-types.ts'

export const quizEditorApi = quizApi.injectEndpoints({
  endpoints: (build) => ({
    /** With the owner's token the correct flags are included. */
    getOwnerQuiz: build.query<OwnerQuiz, string>({
      query: (quizId) => `quizzes/${encodeURIComponent(quizId)}`,
      providesTags: (_result, _error, quizId) => [{ type: 'Quiz', id: quizId }],
    }),
    createQuiz: build.mutation<OwnerQuiz, QuizInput>({
      query: (body) => ({ url: 'quizzes', method: 'POST', body }),
      invalidatesTags: ['MyQuizzes', 'PublicQuizzes'],
    }),
    /** The fields sent replace the stored ones (`questions` replaces them all). */
    updateQuiz: build.mutation<OwnerQuiz, { quizId: string; changes: Partial<QuizInput> }>({
      query: ({ quizId, changes }) => ({ url: `quizzes/${encodeURIComponent(quizId)}`, method: 'PUT', body: changes }),
      invalidatesTags: (_result, _error, { quizId }) => ['MyQuizzes', 'PublicQuizzes', { type: 'Quiz', id: quizId }],
    }),
    /** Read into an ArrayBuffer first: any runtime sends one. */
    uploadImage: build.mutation<{ id: string }, File>({
      queryFn: async (file, _api, _extraOptions, baseQuery) => {
        const result = await baseQuery({ url: 'images', method: 'POST', body: await file.arrayBuffer(), headers: { 'Content-Type': file.type } })
        return result.error === undefined ? { data: result.data as { id: string } } : { error: result.error }
      },
    }),
  }),
})

export const { useGetOwnerQuizQuery, useCreateQuizMutation, useUpdateQuizMutation, useUploadImageMutation } = quizEditorApi

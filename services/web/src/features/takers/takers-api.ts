import { quizApi } from '@/app/api.ts'
import type { TakersPage } from './takers-types.ts'

export const takersApi = quizApi.injectEndpoints({
  endpoints: (build) => ({
    /** Submitted attempts only, newest submission first. Owner only. */
    getTakers: build.query<TakersPage, { quizId: string; page: number }>({
      query: ({ quizId, page }) => ({ url: `quizzes/${encodeURIComponent(quizId)}/attempts`, params: { page } }),
      providesTags: (_result, _error, { quizId }) => [{ type: 'Takers', id: quizId }],
    }),
  }),
})

export const { useGetTakersQuery } = takersApi

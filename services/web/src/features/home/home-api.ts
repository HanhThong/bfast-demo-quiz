import { quizApi } from '@/app/api.ts'
import type { Topic } from '@/shared/types.ts'
import type { PublicQuizPage } from './home-types.ts'

export type JoinTicket = { quizId: string; joinToken: string }

/** Four rows of three on a wide screen. */
export const PAGE_SIZE = 12

export const homeApi = quizApi.injectEndpoints({
  endpoints: (build) => ({
    /** Newest first (ST-3.5). */
    listPublicQuizzes: build.query<PublicQuizPage, { page: number; topic: Topic | null }>({
      query: ({ page, topic }) => ({ url: 'quizzes', params: { page, pageSize: PAGE_SIZE, ...(topic !== null && { topic }) } }),
      providesTags: ['PublicQuizzes'],
    }),
    joinByPin: build.mutation<JoinTicket, string>({
      query: (pin) => ({ url: 'quizzes/join', method: 'POST', body: { pin: pin.trim() } }),
    }),
  }),
})

export const { useListPublicQuizzesQuery, useJoinByPinMutation } = homeApi

/** AC-3.2.2 */
export function isPinComplete(value: string): boolean {
  return /^\d{6}$/.test(value.trim())
}


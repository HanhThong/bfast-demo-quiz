import { quizApi } from '@/app/api.ts'
import type { Session } from '@/shared/types.ts'
import type { LoginFields, RegisterFields } from './auth-rules.ts'

export const authApi = quizApi.injectEndpoints({
  endpoints: (build) => ({
    register: build.mutation<Session, RegisterFields>({
      query: (body) => ({ url: 'auth/register', method: 'POST', body: { ...body, email: body.email.trim(), displayName: body.displayName.trim() } }),
    }),
    /** 401 INVALID_CREDENTIALS for any wrong pair. */
    login: build.mutation<Session, LoginFields>({
      query: (body) => ({ url: 'auth/login', method: 'POST', body: { ...body, email: body.email.trim() } }),
    }),
  }),
})

export const { useRegisterMutation, useLoginMutation } = authApi

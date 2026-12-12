import { createApi, fetchBaseQuery } from '@reduxjs/toolkit/query/react'
import type { BaseQueryFn, FetchArgs, FetchBaseQueryError } from '@reduxjs/toolkit/query/react'

import { signedOut } from '@/app/session-slice.ts'

type WithSession = { auth: { session: { token: string } | null } }

// Relative: nginx (services/web/nginx.conf) serves the web and forwards /api to the API, with the prefix
// stripped, so the bundle names no host and one image serves any.
const rawBaseQuery = fetchBaseQuery({
  baseUrl: '/api',
  prepareHeaders: (headers, { getState }) => {
    const session = (getState() as WithSession).auth.session
    if (session !== null) headers.set('Authorization', `Bearer ${session.token}`)
    return headers
  },
})

/**
 * A token the API no longer takes (expired after 7 days, or the secret changed) ends the session on
 * this device. A 401 to a call made without a token (a wrong password) is only that call's answer.
 */
const baseQuery: BaseQueryFn<string | FetchArgs, unknown, FetchBaseQueryError> = async (args, api, extraOptions) => {
  const hadSession = (api.getState() as WithSession).auth.session !== null
  const result = await rawBaseQuery(args, api, extraOptions)
  const code = (result.error?.data as { code?: unknown } | undefined)?.code
  if (hadSession && result.error?.status === 401 && code === 'UNAUTHENTICATED') api.dispatch(signedOut())
  return result
}

/** Each feature injects its endpoints (`*-api.ts`); the tags are shared, so one feature's write refreshes another's data. */
export const quizApi = createApi({
  reducerPath: 'quizApi',
  baseQuery,
  tagTypes: ['PublicQuizzes', 'MyQuizzes', 'Quiz', 'Takers'],
  endpoints: () => ({}),
})

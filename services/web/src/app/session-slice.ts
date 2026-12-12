import { createSlice } from '@reduxjs/toolkit'
import type { PayloadAction } from '@reduxjs/toolkit'

import type { Session, User } from '@/shared/types.ts'

type AuthState = { session: Session | null }

const initialState: AuthState = { session: null }

const authSlice = createSlice({
  name: 'auth',
  initialState,
  reducers: {
    /** app/listeners.ts keeps it in localStorage (`quiz.session`). */
    signedIn(state, action: PayloadAction<Session>) {
      state.session = action.payload
    },
    /** Read once on load (main.tsx); nothing is written back. */
    sessionRestored(state, action: PayloadAction<Session>) {
      state.session = action.payload
    },
    /** "Sign out", or a token the API refused. */
    signedOut(state) {
      state.session = null
    },
  },
})

export const { signedIn, sessionRestored, signedOut } = authSlice.actions
export const authReducer = authSlice.reducer

export const selectUser = (state: { auth: AuthState }): User | null => state.auth.session?.user ?? null
export const selectSignedIn = (state: { auth: AuthState }): boolean => state.auth.session !== null

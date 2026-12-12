import { createSlice } from '@reduxjs/toolkit'
import type { PayloadAction } from '@reduxjs/toolkit'

/**
 * A stack in the store rather than a router, as in arcenity. A reload starts again from the home
 * screen; only the session and the language survive it, in localStorage.
 */
export type Screen =
  | { name: 'home' }
  | { name: 'play'; quizId: string; joinToken: string | null }
  | { name: 'result' }
  /** Signed out, `auth` picks the tab the login form opens on (the header's Sign in / Sign up). */
  | { name: 'my-quizzes'; auth?: 'login' | 'register' }
  | { name: 'editor'; quizId: string | null }
  | { name: 'takers'; quizId: string; title: string }

export type ScreenName = Screen['name']

const SIGNED_IN_ONLY: readonly ScreenName[] = ['my-quizzes', 'editor', 'takers']

export function needsSignIn(screen: Screen): boolean {
  return SIGNED_IN_ONLY.includes(screen.name)
}

type ScreensState = { stack: Screen[] }

const HOME: Screen = { name: 'home' }
const initialState: ScreensState = { stack: [HOME] }

const sameScreen = (a: Screen, b: Screen) => JSON.stringify(a) === JSON.stringify(b)

const screensSlice = createSlice({
  name: 'screens',
  initialState,
  reducers: {
    screenOpened(state, action: PayloadAction<Screen>) {
      const top = state.stack[state.stack.length - 1]
      if (top === undefined || !sameScreen(top, action.payload)) state.stack.push(action.payload)
    },
    screenClosed(state) {
      if (state.stack.length > 1) state.stack.pop()
    },
    screenReplaced(state, action: PayloadAction<Screen>) {
      state.stack[state.stack.length - 1] = action.payload
    },
    screensReset(state, action: PayloadAction<Screen[] | undefined>) {
      state.stack = action.payload !== undefined && action.payload.length > 0 ? action.payload : [HOME]
    },
  },
})

export const { screenOpened, screenClosed, screenReplaced, screensReset } = screensSlice.actions
export const screensReducer = screensSlice.reducer

export const selectScreen = (state: { screens: ScreensState }): Screen => state.screens.stack[state.screens.stack.length - 1] ?? HOME
export const selectScreenDepth = (state: { screens: ScreensState }): number => state.screens.stack.length

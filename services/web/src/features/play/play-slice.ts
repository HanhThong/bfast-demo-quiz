import { createAsyncThunk, createSlice } from '@reduxjs/toolkit'
import type { PayloadAction } from '@reduxjs/toolkit'

import { readFailure } from '@/app/failure.ts'
import type { Failure } from '@/app/failure.ts'
import { screenOpened } from '@/app/screens.ts'
import { playApi } from './play-api.ts'
import type { StartRequest } from './play-api.ts'
import type { Attempt, PlayQuiz, Result } from './play-types.ts'

/**
 * - `idle`: nothing started; a guest sees the name form.
 * - `starting` / `submitting`: a call in flight, which a second press (or StrictMode's second effect)
 *   does not repeat.
 * - `closed`: the server will take no answers for this attempt any more (already submitted, too late).
 */
type PlayStatus = 'idle' | 'starting' | 'playing' | 'submitting' | 'closed'

type PlayState = {
  status: PlayStatus
  attempt: Attempt | null
  /** The options chosen, per question id. */
  answers: Record<string, string[]>
  failure: Failure | null
}

const initialState: PlayState = { status: 'idle', attempt: null, answers: {}, failure: null }

type ThunkConfig = { state: { play: PlayState }; rejectValue: Failure }

export const startAttempt = createAsyncThunk<Attempt, StartRequest, ThunkConfig>(
  'play/start',
  async (request, { dispatch, rejectWithValue }) => {
    try {
      return await dispatch(playApi.endpoints.startAttempt.initiate(request)).unwrap()
    } catch (error) {
      return rejectWithValue(readFailure(error))
    }
  },
  { condition: (_request, { getState }) => getState().play.status === 'idle' },
)

type SubmittedAttempt = { result: Result; quiz: PlayQuiz; timedOutHere: boolean }

/** On success the result replaces the play screen (app/listeners.ts). `timedOut`: the countdown did it. */
export const submitAttempt = createAsyncThunk<SubmittedAttempt, { timedOut: boolean }, ThunkConfig>(
  'play/submit',
  async ({ timedOut }, { dispatch, getState, rejectWithValue }) => {
    const { attempt, answers } = getState().play
    if (attempt === null) return rejectWithValue({ code: 'ATTEMPT_NOT_FOUND' })
    const body = attempt.quiz.questions.map((question) => ({ questionId: question.id, optionIds: answers[question.id] ?? [] }))
    try {
      const result = await dispatch(playApi.endpoints.submitAttempt.initiate({ attemptId: attempt.attemptId, answers: body })).unwrap()
      return { result, quiz: attempt.quiz, timedOutHere: timedOut }
    } catch (error) {
      return rejectWithValue(readFailure(error))
    }
  },
  { condition: (_request, { getState }) => getState().play.status === 'playing' },
)

const playSlice = createSlice({
  name: 'play',
  initialState,
  reducers: {
    answerToggled(state, action: PayloadAction<{ questionId: string; optionId: string; multiple: boolean }>) {
      if (state.status !== 'playing') return
      const { questionId, optionId, multiple } = action.payload
      const chosen = state.answers[questionId] ?? []
      if (!multiple) state.answers[questionId] = [optionId]
      else state.answers[questionId] = chosen.includes(optionId) ? chosen.filter((id) => id !== optionId) : [...chosen, optionId]
    },
  },
  extraReducers: (builder) => {
    builder
      // The attempt lives in the store, so it outlives its screen: every play screen opened starts blank.
      .addCase(screenOpened, (state, action) => (action.payload.name === 'play' ? initialState : state))
      .addCase(startAttempt.pending, (state) => {
        state.status = 'starting'
        state.failure = null
      })
      .addCase(startAttempt.fulfilled, (state, action) => {
        state.status = 'playing'
        state.attempt = action.payload
        state.answers = {}
      })
      .addCase(startAttempt.rejected, (state, action) => {
        state.status = 'idle'
        state.failure = action.payload ?? { code: null }
      })
      .addCase(submitAttempt.pending, (state) => {
        state.status = 'submitting'
        state.failure = null
      })
      .addCase(submitAttempt.fulfilled, () => initialState)
      .addCase(submitAttempt.rejected, (state, action) => {
        // These close the attempt for good: nothing left to press.
        const code = action.payload?.code ?? null
        state.status = code === 'ALREADY_SUBMITTED' || code === 'TIME_UP' || code === 'ATTEMPT_NOT_FOUND' ? 'closed' : 'playing'
        state.failure = action.payload ?? { code: null }
      })
  },
})

export const { answerToggled } = playSlice.actions
export const playReducer = playSlice.reducer

export const selectPlay = (state: { play: PlayState }): PlayState => state.play

export function countUnanswered(attempt: Attempt, answers: Record<string, string[]>): number {
  return attempt.quiz.questions.filter((question) => (answers[question.id] ?? []).length === 0).length
}

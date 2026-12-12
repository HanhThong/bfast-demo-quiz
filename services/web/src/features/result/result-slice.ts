import { createSlice } from '@reduxjs/toolkit'
import type { PayloadAction } from '@reduxjs/toolkit'

// Play owns these shapes: a result is what play's submit answered, for the quiz it played.
import type { PlayQuiz, Result } from '@/features/play/play-types.ts'

type ResultState = {
  result: Result | null
  /** The questions' and answers' texts, which the result names only by id. */
  quiz: PlayQuiz | null
  /** "Time's up": the countdown submitted the attempt, or the server says it timed out. */
  timedOut: boolean
}

const initialState: ResultState = { result: null, quiz: null, timedOut: false }

const resultSlice = createSlice({
  name: 'result',
  initialState,
  reducers: {
    resultShown(state, action: PayloadAction<{ result: Result; quiz: PlayQuiz; timedOutHere: boolean }>) {
      const { result, quiz, timedOutHere } = action.payload
      state.result = result
      state.quiz = quiz
      state.timedOut = timedOutHere || result.timedOut
    },
  },
})

export const { resultShown } = resultSlice.actions
export const resultReducer = resultSlice.reducer

export const selectResult = (state: { result: ResultState }): ResultState => state.result

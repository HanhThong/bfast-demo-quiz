import { createListenerMiddleware } from '@reduxjs/toolkit'

import { quizApi } from '@/app/api.ts'
import { screenReplaced, screensReset } from '@/app/screens.ts'
import { signedIn, signedOut } from '@/app/session-slice.ts'
import { clearSession, saveSession } from '@/app/session-storage.ts'
import { submitAttempt } from '@/features/play/play-slice.ts'
import { resultShown } from '@/features/result/result-slice.ts'

export const listenerMiddleware = createListenerMiddleware()

listenerMiddleware.startListening({
  actionCreator: signedIn,
  effect: (action) => saveSession(action.payload),
})

// AC-1.3.1: nothing fetched under the old token may stay cached, and the stack restarts so "My
// quizzes" asks to sign in again.
listenerMiddleware.startListening({
  actionCreator: signedOut,
  effect: (_action, api) => {
    clearSession()
    api.dispatch(quizApi.util.resetApiState())
    api.dispatch(screensReset())
  },
})

// The play→result handoff lives here, in the composition root, so play never imports result. The result
// replaces the play screen rather than stacking on it.
listenerMiddleware.startListening({
  actionCreator: submitAttempt.fulfilled,
  effect: (action, api) => {
    api.dispatch(resultShown(action.payload))
    api.dispatch(screenReplaced({ name: 'result' }))
  },
})

import { combineReducers, configureStore } from '@reduxjs/toolkit'

import { quizApi } from '@/app/api.ts'
import { listenerMiddleware } from '@/app/listeners.ts'
import { screensReducer } from '@/app/screens.ts'
import { authReducer } from '@/app/session-slice.ts'
import { playReducer } from '@/features/play/play-slice.ts'
import { resultReducer } from '@/features/result/result-slice.ts'

export const rootReducer = combineReducers({
  screens: screensReducer,
  auth: authReducer,
  play: playReducer,
  result: resultReducer,
  [quizApi.reducerPath]: quizApi.reducer,
})

export type RootState = ReturnType<typeof rootReducer>

type StoreOptions = { autoBatch?: { type: 'tick' } }

/** A factory, so the tests (src/test/render.tsx) build their stores as the app does; only `autoBatch` differs. */
export function createAppStore({ autoBatch }: StoreOptions = {}) {
  return configureStore({
    reducer: rootReducer,
    middleware: (getDefaultMiddleware) => getDefaultMiddleware().prepend(listenerMiddleware.middleware).concat(quizApi.middleware),
    enhancers: (getDefaultEnhancers) => getDefaultEnhancers(autoBatch === undefined ? undefined : { autoBatch }),
    devTools: import.meta.env.DEV,
  })
}

export const store = createAppStore()

export type AppStore = ReturnType<typeof createAppStore>
export type AppDispatch = AppStore['dispatch']

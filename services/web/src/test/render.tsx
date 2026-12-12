import { render } from '@testing-library/react'
import type { ReactElement } from 'react'
import { Provider } from 'react-redux'

import App from '@/App.tsx'
import { screensReset } from '@/app/screens.ts'
import type { Screen } from '@/app/screens.ts'
import { sessionRestored } from '@/app/session-slice.ts'
import { createAppStore } from '@/app/store.ts'
import type { Session } from '@/shared/types.ts'

export * from './fixtures.ts'

/**
 * Every test store tells its subscribers at the end of the tick, not on an animation frame: RTK
 * Query's timers can go off after jsdom is gone, and the frame's fallback then throws (arcenity).
 */
export function makeStore() {
  return createAppStore({ autoBatch: { type: 'tick' } })
}

export type TestStore = ReturnType<typeof makeStore>

type RenderOptions = { session?: Session; screens?: Screen[]; store?: TestStore }

export function renderApp(ui: ReactElement = <App />, { session, screens, store = makeStore() }: RenderOptions = {}) {
  if (session !== undefined) store.dispatch(sessionRestored(session))
  if (screens !== undefined) store.dispatch(screensReset(screens))
  return { store, ...render(<Provider store={store}>{ui}</Provider>) }
}

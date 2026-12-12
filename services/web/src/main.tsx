import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { Provider } from 'react-redux'

import './index.css'
import { initI18n } from '@/app/i18n/index.ts'
import { sessionRestored } from '@/app/session-slice.ts'
import { loadSession } from '@/app/session-storage.ts'
import { store } from '@/app/store.ts'
import App from './App.tsx'

initI18n()

// AC-1.2.2: restored before the first render, so a reload never shows the signed-out header for a frame.
const session = loadSession()
if (session !== null) store.dispatch(sessionRestored(session))

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Provider store={store}>
      <App />
    </Provider>
  </StrictMode>,
)

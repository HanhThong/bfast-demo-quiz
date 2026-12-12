import { useTranslation } from 'react-i18next'

import { useAppDispatch, useAppSelector } from '@/app/hooks.ts'
import { needsSignIn, screenOpened, screensReset, selectScreen } from '@/app/screens.ts'
import { selectUser, signedOut } from '@/app/session-slice.ts'
import { QuizStackIcon, SignInIcon, SignOutIcon } from '@/shared/ui/icons.tsx'
import { LanguageButton } from '@/shared/ui/language-picker.tsx'
import './app-header.css'

/** "My quizzes" reads as the current place on any of these. */
const MY_QUIZZES_SCREENS = new Set(['my-quizzes', 'editor', 'takers'])

function initialsOf(name: string): string {
  const letters = name
    .trim()
    .split(/\s+/)
    .filter((word) => word.length > 0)
    .slice(0, 2)
    .map((word) => [...word][0] ?? '')
  return letters.join('').toLocaleUpperCase()
}

/** On a phone the two text buttons keep only their icons; their words stay as their accessible names. */
export function AppHeader() {
  const { t } = useTranslation()
  const dispatch = useAppDispatch()
  const user = useAppSelector(selectUser)
  const screen = useAppSelector(selectScreen)
  const onMyQuizzes = MY_QUIZZES_SCREENS.has(screen.name)
  // The login form is on screen already: its own tabs and button are the way in, and a second
  // "Sign in" up here would only say the same thing twice.
  const onLoginForm = user === null && needsSignIn(screen)

  return (
    <header className="app-header">
      <div className="app-header-inner">
        <button className="brand" type="button" aria-label={t('app.home')} onClick={() => dispatch(screensReset())}>
          {t('app.name')}
        </button>
        <nav className="header-actions">
          <button
            className="nav-button"
            type="button"
            aria-current={onMyQuizzes ? 'page' : undefined}
            onClick={() => dispatch(screenOpened({ name: 'my-quizzes' }))}
          >
            <QuizStackIcon />
            <span className="nav-label">{t('header.myQuizzes')}</span>
          </button>
          <LanguageButton />
          {user === null && !onLoginForm && (
            <div className="account">
              <button className="nav-button sign-in" type="button" onClick={() => dispatch(screenOpened({ name: 'my-quizzes', auth: 'login' }))}>
                <SignInIcon />
                <span>{t('header.signIn')}</span>
              </button>
              <button className="button primary small sign-up" type="button" onClick={() => dispatch(screenOpened({ name: 'my-quizzes', auth: 'register' }))}>
                {t('header.signUp')}
              </button>
            </div>
          )}
          {user !== null && (
            <div className="account">
              <span className="avatar" aria-hidden="true" title={t('header.signedInAs', { name: user.displayName })}>
                {initialsOf(user.displayName)}
              </span>
              <span className="user-name" title={t('header.signedInAs', { name: user.displayName })}>
                {user.displayName}
              </span>
              <button className="nav-button" type="button" onClick={() => dispatch(signedOut())}>
                <SignOutIcon />
                <span className="nav-label">{t('header.signOut')}</span>
              </button>
            </div>
          )}
        </nav>
      </div>
    </header>
  )
}

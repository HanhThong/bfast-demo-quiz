import { useAppSelector } from '@/app/hooks.ts'
import { needsSignIn, selectScreen, selectScreenDepth } from '@/app/screens.ts'
import type { Screen } from '@/app/screens.ts'
import { selectSignedIn } from '@/app/session-slice.ts'
import { AuthScreen } from '@/features/auth/auth-screen.tsx'
import { HomeScreen } from '@/features/home/home-screen.tsx'
import { MyQuizzesScreen } from '@/features/my-quizzes/my-quizzes-screen.tsx'
import { QuizEditorScreen } from '@/features/quiz-editor/quiz-editor.tsx'
import { PlayScreen } from '@/features/play/play-screen.tsx'
import { ResultScreen } from '@/features/result/result-screen.tsx'
import { TakersScreen } from '@/features/takers/takers-screen.tsx'
import { AppHeader } from '@/shared/ui/app-header.tsx'

function ScreenView({ screen }: { screen: Screen }) {
  switch (screen.name) {
    case 'home':
      return <HomeScreen />
    case 'play':
      return <PlayScreen quizId={screen.quizId} joinToken={screen.joinToken} />
    case 'result':
      return <ResultScreen />
    case 'my-quizzes':
      return <MyQuizzesScreen />
    case 'editor':
      return <QuizEditorScreen quizId={screen.quizId} />
    case 'takers':
      return <TakersScreen quizId={screen.quizId} title={screen.title} />
  }
}

function App() {
  const screen = useAppSelector(selectScreen)
  const depth = useAppSelector(selectScreenDepth)
  const signedIn = useAppSelector(selectSignedIn)
  // A new key per stack position: a screen opened again starts from a clean state.
  const key = `${depth}:${JSON.stringify(screen)}`

  return (
    <div className="app">
      <AppHeader />
      <main className="main">{needsSignIn(screen) && !signedIn ? <AuthScreen key={`auth:${key}`} initialMode={screen.name === 'my-quizzes' ? screen.auth : undefined} /> : <ScreenView key={key} screen={screen} />}</main>
    </div>
  )
}

export default App

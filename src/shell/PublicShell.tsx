import { Sports } from '../screens/Sports'
import { ModeProvider } from './ModeContext'

// What anyone sees at pitcrew.club without signing in: the sports schedule, with game-day
// themes and Buy tickets. Plans and everything else stay behind the crew's sign-in.
export function PublicShell({ onSignIn }: { onSignIn: () => void }) {
  return (
    <ModeProvider role="viewer" guest>
      <div className="shell solo">
        <header className="topbar">
          <h1 className="screen-title">Sports</h1>
          <button className="text-button" onClick={onSignIn}>
            Crew sign in
          </button>
        </header>
        <main className="screen">
          <Sports />
        </main>
      </div>
    </ModeProvider>
  )
}

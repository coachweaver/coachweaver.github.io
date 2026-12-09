import { useState } from 'react'
import { inAppBrowser, useAuth } from './auth/useAuth'
import { GoogleMark } from './components/GoogleMark'
import { useRole } from './auth/useRole'
import { AppShell } from './shell/AppShell'
import { ModeProvider } from './shell/ModeContext'
import { PublicShell } from './shell/PublicShell'
import { useRoute } from './shell/useRoute'
import type { User } from 'firebase/auth'

function SignedIn({ user, onSignOut }: { user: User; onSignOut: () => void }) {
  const role = useRole(user)
  if (role.status === 'loading') return null // a blink while the role is read from the sign-in
  return (
    <ModeProvider role={role.role}>
      <AppShell user={user} onSignOut={onSignOut} />
    </ModeProvider>
  )
}

export default function App() {
  const { state, signIn, signOut, clearError } = useAuth()
  const route = useRoute()
  const [wantsSignIn, setWantsSignIn] = useState(false)
  if (state.status === 'signedIn') return <SignedIn user={state.user} onSignOut={signOut} />
  const signingIn = state.status === 'signingIn'
  const speed = route.tab === 'speed'
  // Anyone can see the schedule without signing in. The sign-in screen shows when the crew asks
  // for it, while signing in, when sign-in went wrong, and for Speed Dating, which needs a name.
  // While Firebase checks for a saved sign-in (usually a blink), only the seal and wordmark show.
  const signOutError = state.status === 'signedOut' && !!state.error
  if (state.status === 'signedOut' && !wantsSignIn && !signOutError && !speed) return <PublicShell onSignIn={() => setWantsSignIn(true)} />
  const backToSchedule = () => {
    clearError()
    setWantsSignIn(false)
    if (speed) window.location.hash = '#/'
  }

  return (
    <main className="page">
      <div className="signin-top">
        <img className="seal" src="/seal.png" width={44} height={44} alt="Greer Middle College Charter High seal" />
        {state.status === 'signedOut' && (
          <button className="text-button" onClick={backToSchedule}>
            Sports schedule
          </button>
        )}
      </div>

      <div className="lead">
        <div className="intro">
          <h1 className="wordmark">
            <img className="logo-light" src="/brand/pit-crew-primary.svg" width={548} height={228} alt="Pit Crew" />
            <img className="logo-dark" src="/brand/pit-crew-reversed.svg" width={548} height={228} alt="" aria-hidden="true" />
          </h1>

          {state.status !== 'loading' && window.location.hash.startsWith('#/speed') ? (
            <div className="signin-info">
              <p className="cheer">Pep Rally Speed Dating</p>
              <p>Sign in to start dating games.</p>
            </div>
          ) : state.status !== 'loading' && (
            <div className="signin-info">
              <p>Crew members sign in with their GMC email to see plans, events and club info.</p>
              <p>The sports schedule is open to everyone, no sign-in needed.</p>
              <p className="cheer">Go Blazers!</p>
            </div>
          )}

          {state.status === 'signedOut' && state.error && (
            <p className="error" role="alert">
              {state.error}
            </p>
          )}
        </div>

        {(state.status === 'signedOut' || signingIn) && (
          <div className="actions">
            <button className="button" onClick={signIn} aria-busy={signingIn}>
              <GoogleMark />
              {signingIn ? 'Signing in…' : 'Sign in with Google'}
            </button>
            {inAppBrowser && (
              <p className="signin-note">Your GMC account may open a Microsoft page. That's the school's login, so sign in there. If it gets stuck, open pitcrew.club in Safari.</p>
            )}
          </div>
        )}
      </div>
    </main>
  )
}

import { inAppBrowser, useAuth } from './auth/useAuth'
import { GoogleMark } from './components/GoogleMark'
import { useRole } from './auth/useRole'
import { AppShell } from './shell/AppShell'
import { ModeProvider } from './shell/ModeContext'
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
  const { state, signIn, signOut } = useAuth()
  if (state.status === 'signedIn') return <SignedIn user={state.user} onSignOut={signOut} />
  const signingIn = state.status === 'signingIn'
  // While Firebase checks for a saved sign-in (usually a blink), only the seal and wordmark show.

  return (
    <main className="page">
      <img className="seal" src="/seal.png" width={44} height={44} alt="Greer Middle College Charter High seal" />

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
              <p>GMC faculty and students can sign in with their GMC email to see the details for every upcoming athletic event.</p>
              <p>Crew members can sign in to see upcoming plans, events and other club info.</p>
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

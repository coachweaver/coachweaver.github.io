import { useAuth } from './auth/useAuth'
import { GoogleMark } from './components/GoogleMark'
import { RallyClock } from './components/RallyClock'

export default function App() {
  const { state, signIn, signOut } = useAuth()
  const signingIn = state.status === 'signingIn'
  // While Firebase checks for a saved sign-in (usually a blink), only the seal and wordmark show.
  const ready = state.status !== 'loading'

  return (
    <main className="page">
      <img className="seal" src="/seal.png" width={44} height={44} alt="Greer Middle College Charter High seal" />

      <div className="lead">
        <div className="intro">
          <h1 className="wordmark">Pit Crew</h1>

          {(state.status === 'signedOut' || signingIn) && (
            <>
              <p className="lede">
                Plan each pep rally and home game, <strong>segment by segment</strong>, weeks before the day.
              </p>
              {state.status === 'signedOut' && state.error && (
                <p className="error" role="alert">
                  {state.error}
                </p>
              )}
            </>
          )}

          {state.status === 'signedIn' && (
            <p className="lede">
              You’re signed in as <strong>{state.user.displayName ?? state.user.email}</strong>. Event planning
              opens here soon.
            </p>
          )}
        </div>

        {(state.status === 'signedOut' || signingIn) && (
          <div className="actions">
            <button className="button" onClick={signIn} aria-busy={signingIn}>
              <GoogleMark />
              {signingIn ? 'Signing in…' : 'Sign in with Google'}
            </button>
          </div>
        )}

        {state.status === 'signedIn' && (
          <div className="actions">
            <button className="button secondary" onClick={signOut}>
              Sign out
            </button>
          </div>
        )}
      </div>

      {ready && <RallyClock />}
    </main>
  )
}

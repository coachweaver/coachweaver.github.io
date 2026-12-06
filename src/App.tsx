import { useAuth } from './auth/useAuth'

export default function App() {
  const { state, signIn, signOut } = useAuth()
  const signingIn = state.status === 'signingIn'

  return (
    <main className="shell">
      <div className="brand">
        <h1 className="wordmark">Pit Crew</h1>
        <div className="divider" aria-hidden="true" />
      </div>

      {/* While Firebase checks for a saved sign-in (usually a blink), only the wordmark shows. */}

      {(state.status === 'signedOut' || signingIn) && (
        <>
          <div className="message">
            <p className="lede">
              Plan pep rallies and home game events weeks ahead. Sign in with your school Google account to see the plan.
            </p>
            {state.status === 'signedOut' && state.error && (
              <p className="error" role="alert">
                {state.error}
              </p>
            )}
          </div>
          <button className="button" onClick={signIn} aria-busy={signingIn}>
            {signingIn ? 'Signing in…' : 'Sign in with Google'}
          </button>
        </>
      )}

      {state.status === 'signedIn' && (
        <>
          <div className="message">
            <p className="lede">
              You’re signed in as {state.user.displayName ?? state.user.email}. Event planning opens here soon.
            </p>
          </div>
          <button className="button secondary" onClick={signOut}>
            Sign out
          </button>
        </>
      )}
    </main>
  )
}

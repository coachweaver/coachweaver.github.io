import { useAuth } from './auth/useAuth'

export default function App() {
  const { state, signIn, signOut } = useAuth()

  return (
    <main className="shell">
      <h1 className="wordmark">Pit Crew</h1>
      <div className="divider" aria-hidden="true" />

      {state.status === 'loading' && <p className="lede">Loading</p>}

      {state.status === 'signedOut' && (
        <>
          <p className="lede">
            Plan pep rallies and home game events weeks ahead. Sign in with your school Google account to see the plan.
          </p>
          {state.error && (
            <p className="error" role="alert">
              {state.error}
            </p>
          )}
          <button className="button" onClick={signIn}>
            Sign in with Google
          </button>
        </>
      )}

      {state.status === 'signedIn' && (
        <>
          <p className="lede">
            You’re signed in as {state.user.displayName ?? state.user.email}. Event planning opens here soon.
          </p>
          <button className="button secondary" onClick={signOut}>
            Sign out
          </button>
        </>
      )}
    </main>
  )
}

import { useEffect, useState } from 'react'
import { GoogleAuthProvider, onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth'
import { auth, SCHOOL_DOMAIN } from '../firebase'
import { isSchoolEmail } from './schoolDomain'

type AuthState =
  | { status: 'loading' }
  | { status: 'signedOut'; error?: string }
  | { status: 'signingIn' }
  | { status: 'signedIn'; user: User }

// Each message says what went wrong and what to do next.
function errorMessage(code: string | undefined): string {
  switch (code) {
    case 'auth/popup-blocked':
      return 'Your browser blocked the sign-in window. Allow pop-ups for pitcrew.club, then try again.'
    case 'auth/network-request-failed':
      return 'Couldn’t reach Google. Check your connection, then try again.'
    default:
      return 'Sign-in didn’t work. Try again.'
  }
}

export function useAuth() {
  const [state, setState] = useState<AuthState>({ status: 'loading' })

  useEffect(() => {
    return onAuthStateChanged(auth, async (user) => {
      if (!user) {
        // Keep an error message that's already showing.
        setState((s) => (s.status === 'signedOut' ? s : { status: 'signedOut' }))
        return
      }
      if (!isSchoolEmail(user.email, SCHOOL_DOMAIN)) {
        await signOut(auth)
        setState({ status: 'signedOut', error: `Use your ${SCHOOL_DOMAIN} school account to sign in.` })
        return
      }
      setState({ status: 'signedIn', user })
    })
  }, [])

  async function signIn() {
    if (state.status === 'signingIn') return // a second tap would cancel the open window
    setState({ status: 'signingIn' })
    const provider = new GoogleAuthProvider()
    // Asks Google to show school accounts first. The real check happens above and in the rules.
    provider.setCustomParameters({ hd: SCHOOL_DOMAIN, prompt: 'select_account' })
    try {
      // A popup works in iPhone Safari. Redirect sign-in breaks there when the site
      // isn't on Firebase Hosting, so we don't use it.
      await signInWithPopup(auth, provider)
      // Success: onAuthStateChanged above takes it from here.
    } catch (e) {
      const code = (e as { code?: string }).code
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        setState({ status: 'signedOut' })
        return
      }
      setState({ status: 'signedOut', error: errorMessage(code) })
    }
  }

  return { state, signIn, signOut: () => signOut(auth) }
}

import { useEffect, useState } from 'react'
import { GoogleAuthProvider, onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth'
import { auth, SCHOOL_DOMAIN } from '../firebase'
import { isSchoolEmail } from './schoolDomain'

type AuthState =
  | { status: 'loading' }
  | { status: 'signedOut'; error?: string }
  | { status: 'signedIn'; user: User }

export function useAuth() {
  const [state, setState] = useState<AuthState>({ status: 'loading' })

  useEffect(() => {
    return onAuthStateChanged(auth, async (user) => {
      if (!user) {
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
    const provider = new GoogleAuthProvider()
    // Asks Google to show school accounts first. The real check happens above and in the rules.
    provider.setCustomParameters({ hd: SCHOOL_DOMAIN, prompt: 'select_account' })
    try {
      // A popup works in iPhone Safari. Redirect sign-in breaks there when the site
      // isn't on Firebase Hosting, so we don't use it.
      await signInWithPopup(auth, provider)
    } catch (e) {
      const code = (e as { code?: string }).code
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') return
      setState({ status: 'signedOut', error: 'Sign-in didn’t work. Try again.' })
    }
  }

  return { state, signIn, signOut: () => signOut(auth) }
}

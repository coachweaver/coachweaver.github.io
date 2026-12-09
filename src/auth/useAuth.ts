import { useEffect, useState } from 'react'
import { GoogleAuthProvider, getRedirectResult, onAuthStateChanged, signInWithPopup, signInWithRedirect, signOut, type User } from 'firebase/auth'
import { auth, SCHOOL_DOMAIN } from '../firebase'
import { isSchoolEmail } from './schoolDomain'
import { isInAppBrowser } from './inAppBrowser'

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

// Saved to an iPhone home screen, the app runs walled off from Safari, and a sign-in pop-up
// can't hand the sign-in back to it. There the sign-in happens on the same page instead: Google
// (and the school's Microsoft sign-in, if it asks) then comes back to pitcrew.club/__/auth, a
// copy of Firebase's sign-in helper hosted on this site so iPhone storage rules allow it.
function installedApp(): boolean {
  return (navigator as Navigator & { standalone?: boolean }).standalone === true || window.matchMedia('(display-mode: standalone)').matches
}
// Same-page sign-in needs the helper on this site, so it's used only when the build points
// sign-in at this site (VITE_FIREBASE_AUTH_DOMAIN is pitcrew.club).
const helperOnSite = typeof location !== 'undefined' && auth.config.authDomain === location.host
// True inside an app's built-in browser, like the Google app on an iPhone.
export const inAppBrowser = typeof navigator !== 'undefined' && isInAppBrowser(navigator.userAgent)

export function useAuth() {
  const [state, setState] = useState<AuthState>({ status: 'loading' })

  // Coming back from a same-page sign-in: show what went wrong, if anything did.
  useEffect(() => {
    getRedirectResult(auth).catch((e) => setState({ status: 'signedOut', error: errorMessage((e as { code?: string }).code) }))
  }, [])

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
      if ((installedApp() || inAppBrowser) && helperOnSite) {
        await signInWithRedirect(auth, provider) // leaves the page, and comes back signed in
        return
      }
      // In a browser tab a pop-up keeps your place, and works in iPhone Safari.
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

  // Back to the schedule from the sign-in screen: an old error shouldn't greet you next time.
  const clearError = () => setState((s) => (s.status === 'signedOut' && s.error ? { status: 'signedOut' } : s))

  return { state, signIn, signOut: () => signOut(auth), clearError }
}

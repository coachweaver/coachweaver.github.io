import { initializeApp } from 'firebase/app'
import { connectAuthEmulator, getAuth } from 'firebase/auth'
import { connectFirestoreEmulator, getFirestore } from 'firebase/firestore'
import { connectFunctionsEmulator, getFunctions } from 'firebase/functions'

const env = import.meta.env

export const app = initializeApp({
  apiKey: env.VITE_FIREBASE_API_KEY,
  authDomain: env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: env.VITE_FIREBASE_PROJECT_ID,
  appId: env.VITE_FIREBASE_APP_ID,
  messagingSenderId: env.VITE_FIREBASE_MESSAGING_SENDER_ID,
})

export const auth = getAuth(app)
export const db = getFirestore(app)
export const functions = getFunctions(app)

// The school's Google Workspace domain. Phase 2 also enforces this in the security rules.
export const SCHOOL_DOMAIN = env.VITE_SCHOOL_DOMAIN ?? 'greermiddlecollege.org'

// While developing, everything talks to the local emulators, never to real data.
// A production build always uses the real project, even if the flag is left on.
if (import.meta.env.DEV && import.meta.env.VITE_USE_EMULATORS === 'true') {
  connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true })
  connectFirestoreEmulator(db, '127.0.0.1', 8080)
  connectFunctionsEmulator(functions, '127.0.0.1', 5001)
}

// Dev and emulators only: lets a test (or you, in the browser console) sign in as one of the
// fake accounts from scripts/devUsers.ts, e.g. __devSignIn('dev-officer'). It never exists in
// a production build, because import.meta.env.DEV is false there and the code is removed.
if (import.meta.env.DEV && import.meta.env.VITE_USE_EMULATORS === 'true') {
  ;(window as unknown as Record<string, unknown>).__devSignIn = async (who: string) => {
    const { GoogleAuthProvider, signInWithCredential } = await import('firebase/auth')
    const email = `${who}@${SCHOOL_DOMAIN}`
    const fakeToken = JSON.stringify({ sub: who, email, email_verified: true })
    return signInWithCredential(auth, GoogleAuthProvider.credential(fakeToken))
  }
}

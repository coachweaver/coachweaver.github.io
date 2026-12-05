import { initializeApp } from 'firebase/app'
import { connectAuthEmulator, getAuth } from 'firebase/auth'
import { connectFirestoreEmulator, getFirestore } from 'firebase/firestore'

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

// The school's Google Workspace domain. Phase 2 also enforces this in the security rules.
export const SCHOOL_DOMAIN = env.VITE_SCHOOL_DOMAIN ?? 'greermiddlecollege.org'

// While developing, everything talks to the local emulators, never to real data.
// A production build always uses the real project, even if the flag is left on.
if (env.DEV && env.VITE_USE_EMULATORS === 'true') {
  connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true })
  connectFirestoreEmulator(db, '127.0.0.1', 8080)
}

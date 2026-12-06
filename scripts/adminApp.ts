// Shared setup for the one-time scripts in this folder.
// By default every script talks to the local emulators. Real data needs the --live flag,
// and uses your own Google sign-in (gcloud application default credentials), never a key file.
import { initializeApp } from 'firebase-admin/app'
import { getAuth } from 'firebase-admin/auth'
import { getFirestore } from 'firebase-admin/firestore'

export const PROJECT_ID = 'pit-crew-planner'
export const live = process.argv.includes('--live')

if (!live) {
  process.env.FIRESTORE_EMULATOR_HOST ??= '127.0.0.1:8080'
  process.env.FIREBASE_AUTH_EMULATOR_HOST ??= '127.0.0.1:9099'
}

initializeApp({ projectId: PROJECT_ID })

export const auth = getAuth()
export const db = getFirestore()

// Arguments other than flags, in order.
export const args = process.argv.slice(2).filter((a) => !a.startsWith('--'))

console.log(live ? `Using REAL data in ${PROJECT_ID}.` : 'Using the local emulators.')

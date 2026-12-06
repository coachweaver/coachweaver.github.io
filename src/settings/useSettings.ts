import { useEffect, useState } from 'react'
import { doc, onSnapshot } from 'firebase/firestore'
import { db } from '../firebase'
import type { AppSettings } from '../lib/settingsDefaults'

export type SettingsState =
  | { status: 'loading' }
  | { status: 'missing' }
  | { status: 'error' }
  | { status: 'ready'; settings: AppSettings }

// Live copy of settings/app, so a sponsor's edit shows up everywhere at once.
export function useSettings(): SettingsState {
  const [state, setState] = useState<SettingsState>({ status: 'loading' })
  useEffect(
    () =>
      onSnapshot(
        doc(db, 'settings/app'),
        (snap) => setState(snap.exists() ? { status: 'ready', settings: snap.data() as AppSettings } : { status: 'missing' }),
        () => setState({ status: 'error' }),
      ),
    [],
  )
  return state
}

import { useEffect, useState } from 'react'
import { doc, onSnapshot } from 'firebase/firestore'
import { db } from '../firebase'
import type { AppSettings } from '../lib/settingsDefaults'

export type SettingsState =
  | { status: 'loading' }
  | { status: 'missing' }
  | { status: 'error' }
  | { status: 'ready'; settings: AppSettings }

// Live copy of settings/app, so a sponsor's edit shows up everywhere at once. Visitors who
// haven't signed in can't read settings, so for them (on: false) it stays missing.
export function useSettings(on = true): SettingsState {
  const [state, setState] = useState<SettingsState>(on ? { status: 'loading' } : { status: 'missing' })
  useEffect(
    () =>
      !on
        ? undefined
        : onSnapshot(
        doc(db, 'settings/app'),
        (snap) => setState(snap.exists() ? { status: 'ready', settings: snap.data() as AppSettings } : { status: 'missing' }),
        () => setState({ status: 'error' }),
      ),
    [on],
  )
  return state
}

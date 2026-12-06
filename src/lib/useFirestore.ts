import { useEffect, useState } from 'react'
import { onSnapshot, type DocumentReference, type Query } from 'firebase/firestore'

export type Live<T> = { status: 'loading' } | { status: 'error' } | { status: 'ready'; data: T }

// Live list from a query. Each item carries its document id.
export function useLiveQuery<T>(q: Query | null, deps: unknown[]): Live<(T & { id: string })[]> {
  const [state, setState] = useState<Live<(T & { id: string })[]>>({ status: 'loading' })
  useEffect(() => {
    if (!q) return
    setState({ status: 'loading' })
    return onSnapshot(
      q,
      (snap) => setState({ status: 'ready', data: snap.docs.map((d) => ({ ...(d.data() as T), id: d.id })) }),
      () => setState({ status: 'error' }),
    )
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps)
  return state
}

// Live single document. data is null when it doesn't exist.
export function useLiveDoc<T>(ref: DocumentReference | null, deps: unknown[]): Live<(T & { id: string }) | null> {
  const [state, setState] = useState<Live<(T & { id: string }) | null>>({ status: 'loading' })
  useEffect(() => {
    if (!ref) return
    setState({ status: 'loading' })
    return onSnapshot(
      ref,
      (snap) => setState({ status: 'ready', data: snap.exists() ? { ...(snap.data() as T), id: snap.id } : null }),
      () => setState({ status: 'error' }),
    )
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps)
  return state
}

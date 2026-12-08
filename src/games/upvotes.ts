import { useMemo } from 'react'
import { collection, doc, serverTimestamp, setDoc } from 'firebase/firestore'
import { db } from '../firebase'
import { useLiveQuery } from '../lib/useFirestore'
import { tallyUpvotes } from '../../shared/gameDraft'

// Everyone's upvotes, live: one list of game ids per person. The tally is added up here.
export function useUpvotes(uid: string, on = true) {
  const q = useLiveQuery<{ games?: string[] }>(on ? collection(db, 'upvotes') : null, [on])
  return useMemo(() => {
    const docs = q.status === 'ready' ? q.data : []
    const mineList = docs.find((d) => d.id === uid)?.games ?? []
    return {
      tally: tallyUpvotes(docs.map((d) => d.games ?? [])),
      mine: new Set(mineList),
      toggle: (gameId: string) => {
        const next = mineList.includes(gameId) ? mineList.filter((x) => x !== gameId) : [...mineList, gameId]
        return setDoc(doc(db, 'upvotes', uid), { games: next, updatedAt: serverTimestamp() })
      },
    }
  }, [q, uid])
}

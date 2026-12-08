import { useEffect, useMemo, useState } from 'react'
import { collection, collectionGroup, onSnapshot, query, type Query } from 'firebase/firestore'
import { db } from '../firebase'
import { useLiveQuery } from '../lib/useFirestore'
import type { Game } from '../games/gameLogic'
import { tallyGames, type Choice, type FullVote } from '../../shared/speed'
import type { VoteDoc } from './speedData'

// Every vote in one session, or across all of them ('all'), live. Sponsors only.
export function useVotes(sessionId: string | 'all' | null) {
  const [votes, setVotes] = useState<FullVote[] | null>(null)
  useEffect(() => {
    if (!sessionId) return
    setVotes(null)
    const q: Query = sessionId === 'all' ? query(collectionGroup(db, 'votes')) : collection(db, 'speedSessions', sessionId, 'votes')
    return onSnapshot(
      q,
      (snap) =>
        setVotes(
          snap.docs.map((d) => {
            const v = d.data() as VoteDoc
            return {
              uid: v.uid,
              name: v.name,
              gameId: v.gameId,
              choice: v.choice,
              reasons: v.reasons ?? [],
              note: v.note ?? '',
              round: v.round,
              position: v.position,
              seconds: v.seconds,
              castAtMs: v.castAt ? v.castAt.toMillis() : null,
              sessionId: d.ref.parent.parent?.id ?? '',
            }
          }),
        ),
      () => setVotes([]),
    )
  }, [sessionId])
  return votes
}

export function useOverrides(on: boolean) {
  const q = useLiveQuery<{ verdict: Choice }>(on ? collection(db, 'gameVerdicts') : null, [on])
  return useMemo(() => new Map(q.status === 'ready' ? q.data.map((d) => [d.id, d.verdict]) : []), [q])
}

export function useResults(games: Game[], votes: FullVote[] | null) {
  return useMemo(() => (votes ? tallyGames(games, votes) : null), [games, votes])
}

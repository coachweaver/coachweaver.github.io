import { useEffect, useState } from 'react'
import { collection, doc, limit, onSnapshot, orderBy, query, serverTimestamp, setDoc, where, type Timestamp } from 'firebase/firestore'
import { httpsCallable } from 'firebase/functions'
import { db, functions } from '../firebase'
import { useLiveQuery } from '../lib/useFirestore'
import type { Choice, Reason, SessionStatus } from '../../shared/speed'

export type SessionDoc = {
  status: SessionStatus
  lengthMin: number
  startedAt?: Timestamp | null
  endedAt?: Timestamp | null
  createdAt?: Timestamp | null
  createdBy: string
  playerCount?: number
}
export type Session = SessionDoc & { id: string; startedAtMs: number | null }

export type DealDoc = { uid: string; round: number; gameIds: string[]; reservedAt?: Timestamp | null }
export type VoteDoc = {
  uid: string
  name: string
  gameId: string
  dealId: string
  choice: Choice
  reasons: Reason[]
  note: string
  round: number
  position: number
  seconds: number
  castAt?: Timestamp | null
}

const ms = (t?: Timestamp | null) => (t ? t.toMillis() : null)
export const withMs = (s: SessionDoc & { id: string }): Session => ({ ...s, startedAtMs: ms(s.startedAt) })

// The newest session: the one the room is playing, or the last one played.
export function useCurrentSession() {
  const q = useLiveQuery<SessionDoc>(query(collection(db, 'speedSessions'), orderBy('createdAt', 'desc'), limit(1)), [])
  if (q.status !== 'ready') return q
  return { status: 'ready' as const, data: q.data[0] ? withMs(q.data[0]) : null }
}

export function useSessions(on: boolean) {
  return useLiveQuery<SessionDoc>(on ? query(collection(db, 'speedSessions'), orderBy('createdAt', 'desc')) : null, [on])
}

// A clock that ticks once a second, for phases and the room screen's countdown.
export function useNow(everyMs = 1000) {
  const [now, setNow] = useState(Date.now())
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), everyMs)
    return () => clearInterval(t)
  }, [everyMs])
  return now
}

export type DealResult = { status: 'dealt' | 'open'; dealId: string } | { status: 'allSeen' | 'timeUp' | 'lobby' | 'ended' }
export const dealCall = httpsCallable<{ sessionId: string }, DealResult>(functions, 'speedDeal')

// The player's own deals and votes in a session, live. pending is true while a vote is still
// on its way to the server (offline, or a slow connection), which shows "Saving…".
export function useMyPlay(sessionId: string | null, uid: string) {
  const [deals, setDeals] = useState<(DealDoc & { id: string })[] | null>(null)
  const [votes, setVotes] = useState<(VoteDoc & { id: string })[] | null>(null)
  const [pending, setPending] = useState(false)
  useEffect(() => {
    if (!sessionId) return
    setDeals(null)
    setVotes(null)
    const base = (name: string) => query(collection(db, 'speedSessions', sessionId, name), where('uid', '==', uid))
    const a = onSnapshot(base('deals'), (s) => setDeals(s.docs.map((d) => ({ ...(d.data() as DealDoc), id: d.id })).sort((x, y) => x.round - y.round)), () => setDeals([]))
    const b = onSnapshot(
      base('votes'),
      { includeMetadataChanges: true },
      (s) => {
        setVotes(s.docs.map((d) => ({ ...(d.data() as VoteDoc), id: d.id })))
        setPending(s.metadata.hasPendingWrites)
      },
      () => setVotes([]),
    )
    return () => {
      a()
      b()
    }
  }, [sessionId, uid])
  return { deals, votes, pending }
}

// Votes wait in this device's storage until the server has them, so a vote cast offline, or
// just before a refresh, still lands. Each vote's id is the player and the game, and a vote
// can only be created once, so sending one twice can't count it twice.
const QUEUE = 'speedVoteQueue'
type Queued = { sessionId: string; id: string; vote: Omit<VoteDoc, 'castAt'> }

function readQueue(): Queued[] {
  try {
    return JSON.parse(localStorage.getItem(QUEUE) ?? '[]') as Queued[]
  } catch {
    return []
  }
}
function writeQueue(q: Queued[]) {
  try {
    localStorage.setItem(QUEUE, JSON.stringify(q))
  } catch {
    // Storage full or blocked: the vote still goes out while this page stays open.
  }
}

function send(item: Queued) {
  setDoc(doc(db, 'speedSessions', item.sessionId, 'votes', item.id), { ...item.vote, castAt: serverTimestamp() })
    .catch(() => {
      // Refused: already counted (a second tab, or a resend), or the session ended. Either way, drop it.
    })
    .finally(() => writeQueue(readQueue().filter((x) => !(x.sessionId === item.sessionId && x.id === item.id))))
}

export function castVote(sessionId: string, vote: Omit<VoteDoc, 'castAt'>) {
  const item = { sessionId, id: `${vote.uid}_${vote.gameId}`, vote }
  writeQueue([...readQueue().filter((x) => !(x.sessionId === sessionId && x.id === item.id)), item])
  send(item)
}

// Votes still waiting from before a refresh, for this session.
export function flushQueue(sessionId: string, uid: string) {
  readQueue()
    .filter((x) => x.sessionId === sessionId && x.vote.uid === uid)
    .forEach(send)
}

export function queuedFor(sessionId: string, uid: string): Omit<VoteDoc, 'castAt'>[] {
  return readQueue()
    .filter((x) => x.sessionId === sessionId && x.vote.uid === uid)
    .map((x) => x.vote)
}

// Sponsors can read every player record, so the host page and room screen count them directly.
export function usePlayerCount(sessionId: string | null) {
  const [n, setN] = useState<number | null>(null)
  useEffect(() => {
    if (!sessionId) return
    return onSnapshot(collection(db, 'speedSessions', sessionId, 'players'), (s) => setN(s.size), () => setN(null))
  }, [sessionId])
  return n
}

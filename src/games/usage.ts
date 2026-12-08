import { useEffect, useMemo, useState } from 'react'
import { addDoc, collection, collectionGroup, deleteDoc, doc, onSnapshot, query, serverTimestamp, where } from 'firebase/firestore'
import { db } from '../firebase'
import { useLiveQuery } from '../lib/useFirestore'
import { todayInSchool } from '../../shared/milestones'

// One time a game was played at a real event.
export type GameUse = { date: string; label: string; from: 'plan' | 'log'; id: string; eventId?: string }

type Ev = { title: string; date: string; demo?: boolean }

// Every past use of every game: game segments in events that already happened (counted by the
// app, so nobody has to log them), plus uses logged by hand for rallies from before the app.
export function useGameUses(on = true) {
  // Game segments across every event, each with the event it sits in.
  const [segs, setSegs] = useState<{ id: string; gameId: string; eventId: string }[] | null>(null)
  useEffect(() => {
    if (!on) return
    return onSnapshot(
      query(collectionGroup(db, 'segments'), where('gameId', '>', '')),
      (snap) => setSegs(snap.docs.map((d) => ({ id: d.id, gameId: String(d.get('gameId')), eventId: d.ref.parent.parent?.id ?? '' }))),
      () => setSegs([]),
    )
  }, [on])
  const events = useLiveQuery<Ev>(on ? collection(db, 'events') : null, [on])
  const logs = useLiveQuery<{ gameId: string; date: string; note: string }>(on ? collection(db, 'gameUses') : null, [on])
  return useMemo(() => {
    const today = todayInSchool()
    const byEvent = new Map(events.status === 'ready' ? events.data.map((e) => [e.id, e]) : [])
    const out = new Map<string, GameUse[]>()
    const add = (gameId: string, u: GameUse) => out.set(gameId, [...(out.get(gameId) ?? []), u])
    for (const s of segs ?? []) {
      const e = byEvent.get(s.eventId)
      if (!e || e.demo || e.date >= today) continue
      add(s.gameId, { date: e.date, label: e.title, from: 'plan', id: s.id, eventId: s.eventId })
    }
    if (logs.status === 'ready') for (const l of logs.data) add(l.gameId, { date: l.date, label: l.note, from: 'log', id: l.id })
    for (const list of out.values()) list.sort((a, b) => b.date.localeCompare(a.date))
    const counts = new Map([...out].map(([k, v]) => [k, v.length]))
    return { uses: out, counts }
  }, [segs, events, logs])
}

export const logGameUse = (gameId: string, date: string, note: string, uid: string) =>
  addDoc(collection(db, 'gameUses'), { gameId, date, note: note.trim(), addedBy: uid, createdAt: serverTimestamp() })

export const removeGameUse = (id: string) => deleteDoc(doc(db, 'gameUses', id))

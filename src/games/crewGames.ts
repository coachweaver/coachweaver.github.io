import { useMemo } from 'react'
import { collection, deleteDoc, deleteField, doc, serverTimestamp, setDoc, updateDoc, type Timestamp } from 'firebase/firestore'
import { httpsCallable } from 'firebase/functions'
import { db, functions } from '../firebase'
import { useLiveQuery } from '../lib/useFirestore'
import { cleanGame, type CrewGameFields, type CrewGameStatus, type GameCoachReply } from '../../shared/gameDraft'
import type { Game } from './gameLogic'
import { useGames } from './useGames'

export type CrewGame = CrewGameFields & {
  id: string
  status: CrewGameStatus
  createdBy: string
  createdAt?: Timestamp | null
  approvedBy?: string | null
}

export const isCrewId = (id: string) => id.startsWith('crew-')

// A crew game in the same shape as an imported one, so the list, page and picker treat them alike.
export const asGame = (c: CrewGame): Game => ({
  id: c.id,
  title: c.title,
  oneLiner: c.oneLiner,
  howToWin: c.howToWin,
  howToPlay: c.howToPlay,
  rules: c.rules,
  whoPlays: c.whoPlays,
  seasonal: null,
})

export function useCrewGames(on = true) {
  const q = useLiveQuery<Omit<CrewGame, 'id'>>(on ? collection(db, 'crewGames') : null, [on])
  return useMemo(() => ({ status: q.status, list: q.status === 'ready' ? (q.data as CrewGame[]) : [] }), [q])
}

// The whole bank: the imported games plus every approved crew game.
export function useAllGames(on = true) {
  const bank = useGames(on)
  const crew = useCrewGames(on)
  return useMemo(() => {
    const approved = crew.list.filter((c) => c.status === 'approved').map(asGame)
    return { status: bank.status, games: [...bank.games, ...approved], crew: crew.list }
  }, [bank, crew])
}

// Firestore-style random id, with the crew- prefix the rules expect.
function newId() {
  const abc = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789'
  const bytes = crypto.getRandomValues(new Uint8Array(20))
  return 'crew-' + Array.from(bytes, (b) => abc[b % abc.length]).join('')
}

// Saves the form. A new game starts as a draft. Returns the game's id.
export async function saveCrewGame(id: string | null, fields: CrewGameFields, uid: string): Promise<string> {
  const g = cleanGame(fields)
  if (id) {
    await updateDoc(doc(db, 'crewGames', id), { ...g, updatedAt: serverTimestamp() })
    return id
  }
  const fresh = newId()
  await setDoc(doc(db, 'crewGames', fresh), { ...g, status: 'draft', createdBy: uid, createdAt: serverTimestamp(), updatedAt: serverTimestamp() })
  return fresh
}

export const approveGame = (id: string, uid: string) =>
  updateDoc(doc(db, 'crewGames', id), { status: 'approved', approvedBy: uid, approvedAt: serverTimestamp(), updatedAt: serverTimestamp() })

export const sendBackToDraft = (id: string) =>
  updateDoc(doc(db, 'crewGames', id), { status: 'draft', approvedBy: deleteField(), approvedAt: deleteField(), updatedAt: serverTimestamp() })

export const deleteCrewGame = (id: string) => deleteDoc(doc(db, 'crewGames', id))

export const askKevinAboutGame = httpsCallable<{ game: Partial<CrewGameFields>; question?: string; gameId?: string | null }, GameCoachReply>(functions, 'gameCoach')

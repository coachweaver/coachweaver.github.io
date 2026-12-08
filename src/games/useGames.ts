import { doc } from 'firebase/firestore'
import { db } from '../firebase'
import { useLiveDoc } from '../lib/useFirestore'
import type { Game } from './gameLogic'

// Every game card in one document (meta/gamesIndex), written by scripts/importGames.ts.
export function useGames(on = true) {
  const index = useLiveDoc<{ games: Game[]; count: number }>(on ? doc(db, 'meta', 'gamesIndex') : null, [on])
  const games = index.status === 'ready' ? index.data?.games ?? [] : []
  return { status: index.status, games }
}

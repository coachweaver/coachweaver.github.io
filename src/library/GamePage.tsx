import { doc } from 'firebase/firestore'
import { db } from '../firebase'
import { useLiveDoc } from '../lib/useFirestore'
import { useMode } from '../shell/ModeContext'
import type { Game } from '../games/gameLogic'
import { GameFace, GameSourceNote } from '../games/GameParts'

// One Game Bank game in full. To use it in a rally, pick it from a game segment's Game Bank button.
export function GamePage({ id }: { id: string }) {
  const mode = useMode()
  const gameId = decodeURIComponent(id)
  const live = useLiveDoc<Omit<Game, 'id'>>(doc(db, 'games', gameId), [id])
  if (live.status === 'loading') return null
  if (live.status === 'error' || !live.data) {
    return (
      <section className="empty">
        <h2 className="empty-title">Game not found</h2>
        <p className="empty-text">It may have been taken out of the Game Bank.</p>
        <a className="button secondary" href="#/library/games">Back to the Game Bank</a>
      </section>
    )
  }
  const game = { ...live.data, id: gameId } as Game
  return (
    <article className="stack game-page">
      <h2 className="event-name">{game.title}</h2>
      <GameFace game={game} />
      {mode.can('manageClub') && <GameSourceNote id={gameId} />}
      {mode.can('editPlan') && (
        <p className="hint">To use it, open a game segment in a plan and tap Pick from the Game Bank. It fills in the title, the steps, how to win and who plays.</p>
      )}
    </article>
  )
}

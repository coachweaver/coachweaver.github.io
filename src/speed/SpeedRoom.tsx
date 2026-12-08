import { useMemo } from 'react'
import { useGames } from '../games/useGames'
import { MIN_REVIEWS, clockText, msLeft, phaseOf } from '../../shared/speed'
import { useCurrentSession, useNow, usePlayerCount } from './speedData'
import { useVotes } from './useResults'

// The room screen, projected while people play: time left, players, reviews and coverage.
// Progress only. It never shows how any game is doing, so nobody's vote is swayed.
export function SpeedRoom() {
  const s = useCurrentSession()
  const now = useNow(500)
  const { games } = useGames()
  const session = s.status === 'ready' ? s.data : null
  const votes = useVotes(session?.id ?? null)
  const players = usePlayerCount(session?.id ?? null)
  const counts = useMemo(() => {
    const m = new Map<string, number>()
    votes?.forEach((v) => m.set(v.gameId, (m.get(v.gameId) ?? 0) + 1))
    return m
  }, [votes])

  if (!session) return <div className="room"><p className="room-big">No session open</p></div>
  const phase = phaseOf(session, now)
  const covered = games.filter((g) => (counts.get(g.id) ?? 0) >= MIN_REVIEWS).length
  const time = phase === 'lobby' ? clockText(session.lengthMin * 60_000) : phase === 'live' ? clockText(msLeft(session, now)) : '0:00'

  return (
    <div className={`room ${phase}`}>
      <header className="room-head">
        <h1>Pep Rally Speed Dating</h1>
        <p>{phase === 'lobby' ? 'Open the link on your phone and wait for the start' : phase === 'live' ? 'Keep, Revise or Scrap' : 'Time’s up. Finish your round.'}</p>
      </header>
      <dl className="room-stats">
        <div className="room-time">
          <dt>Time left</dt>
          <dd>{time}</dd>
        </div>
        <div>
          <dt>Players</dt>
          <dd>{players ?? session.playerCount ?? 0}</dd>
        </div>
        <div>
          <dt>Reviews</dt>
          <dd>{votes?.length ?? 0}</dd>
        </div>
        <div>
          <dt>Games with {MIN_REVIEWS}+ reviews</dt>
          <dd>
            {covered} <small>of {games.length}</small>
          </dd>
        </div>
      </dl>
      <ol className="room-grid" aria-label={`${covered} of ${games.length} games have ${MIN_REVIEWS} or more reviews`}>
        {games.map((g) => {
          const n = Math.min(counts.get(g.id) ?? 0, MIN_REVIEWS)
          return <li key={g.id} className={`room-tile n${n}`} />
        })}
      </ol>
    </div>
  )
}

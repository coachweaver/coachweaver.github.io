import { useMemo, useState } from 'react'
import { filterGames, type GameFilter } from '../games/gameLogic'
import { HolidayTag } from '../games/GameParts'
import { HolidayFilter } from '../games/HolidayFilter'
import { useGames } from '../games/useGames'
import { SpeedBanner } from '../speed/SpeedBanner'

// Kept for the visit, so going back from a game keeps your search.
let saved: GameFilter = { search: '', holiday: 'any' }

// Every game in the Game Bank, to browse at a meeting or while planning.
export function GameBank() {
  const { status, games } = useGames()
  const [f, setF] = useState<GameFilter>(saved)
  const results = useMemo(() => filterGames(games, f), [games, f])
  const set = (patch: Partial<GameFilter>) => {
    saved = { ...f, ...patch }
    setF(saved)
  }

  if (status === 'loading') return null
  if (status === 'error') return <p className="error" role="alert">The Game Bank didn’t load. Check your connection, then reload.</p>
  if (games.length === 0) {
    return (
      <section className="empty">
        <h2 className="empty-title">No games yet</h2>
        <p className="empty-text">The Game Bank holds every game the club can run. A sponsor imports it once, then every game shows here.</p>
      </section>
    )
  }

  return (
    <div className="stack">
      <SpeedBanner />
      <div className="field">
        <label className="field-label" htmlFor="bank-search">Search games</label>
        <input id="bank-search" className="input" type="search" value={f.search} onChange={(e) => set({ search: e.target.value })} placeholder="e.g. relay, balloons, teachers" autoComplete="off" />
      </div>
      <HolidayFilter value={f.holiday} onChange={(holiday) => set({ holiday })} name="bank" />
      <p className="hint" aria-live="polite">
        {results.length === games.length ? `${games.length} games` : `${results.length} of ${games.length} games`}
      </p>

      {results.length === 0 ? (
        <div className="empty compact">
          <p className="empty-text">No games match that search.</p>
          <button className="button secondary" onClick={() => set({ search: '', holiday: 'any' })}>
            Clear the search
          </button>
        </div>
      ) : (
        <ul className="game-list">
          {results.map((g) => (
            <li key={g.id}>
              <a className="game-card" href={`#/library/games/${encodeURIComponent(g.id)}`}>
                <span className="game-title">{g.title}</span>
                <span className="game-hook">{g.oneLiner}</span>
                <span className="game-meta">
                  {g.whoPlays}
                  <HolidayTag seasonal={g.seasonal} />
                </span>
              </a>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

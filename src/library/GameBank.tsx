import { useMemo, useState } from 'react'
import { doc } from 'firebase/firestore'
import { db } from '../firebase'
import { useLiveDoc } from '../lib/useFirestore'
import { cleanTitle, filterGames, type GameCard, type GameFilter } from '../games/gameLogic'
import { metaLine, MoreGameFilters } from '../games/GameParts'

const PAGE = 25
// Kept for the visit, so going back from a game keeps your search and how far you scrolled the list.
let saved: { f: GameFilter; shown: number } = { f: { search: '', energy: '', prep: '', players: null, maxMinutes: null }, shown: PAGE }

// Every finished game in the Game Bank, to browse at a meeting or while planning.
export function GameBank() {
  const index = useLiveDoc<{ cards: GameCard[]; count: number }>(doc(db, 'meta', 'gamesIndex'), [])
  const [f, setF] = useState<GameFilter>(saved.f)
  const [shown, setShownState] = useState(saved.shown)
  const cards = index.status === 'ready' ? index.data?.cards ?? [] : []
  const results = useMemo(() => filterGames(cards, f), [cards, f])

  const setShown = (n: number) => {
    saved = { ...saved, shown: n }
    setShownState(n)
  }
  const set = (patch: Partial<GameFilter>) => {
    const next = { ...f, ...patch }
    saved = { f: next, shown: PAGE }
    setF(next)
    setShownState(PAGE)
  }

  if (index.status === 'loading') return null
  if (index.status === 'error') return <p className="error" role="alert">The Game Bank didn’t load. Check your connection, then reload.</p>
  if (cards.length === 0) {
    return (
      <section className="empty">
        <h2 className="empty-title">No games yet</h2>
        <p className="empty-text">The Game Bank holds every game the club can run, with steps and supplies. A sponsor imports it once, then every game shows here.</p>
      </section>
    )
  }

  return (
    <div className="stack">
      <div className="field">
        <label className="field-label" htmlFor="bank-search">Search games</label>
        <input id="bank-search" className="input" type="search" value={f.search} onChange={(e) => set({ search: e.target.value })} placeholder="Relay, balloons, trivia" autoComplete="off" />
      </div>
      <MoreGameFilters f={f} set={set} name="bank" />
      <p className="hint" aria-live="polite">
        {results.length === cards.length ? `${cards.length} games` : `${results.length} of ${cards.length} games`}
      </p>

      {results.length === 0 ? (
        <div className="empty compact">
          <p className="empty-text">No games match. Try fewer filters.</p>
          <button className="button secondary" onClick={() => set({ search: '', energy: '', prep: '', players: null })}>
            Clear filters
          </button>
        </div>
      ) : (
        <ul className="game-list">
          {results.slice(0, shown).map((c) => (
            <li key={c.id}>
              <a className="game-card" href={`#/library/games/${encodeURIComponent(c.id)}`}>
                <span className="game-title">{cleanTitle(c.title)}</span>
                {c.hook && <span className="game-hook">{c.hook}</span>}
                <span className="game-meta">{metaLine(c)}</span>
              </a>
            </li>
          ))}
        </ul>
      )}
      {results.length > shown && (
        <button className="button secondary" onClick={() => setShown(shown + PAGE)}>
          Show {Math.min(PAGE, results.length - shown)} more
        </button>
      )}
    </div>
  )
}

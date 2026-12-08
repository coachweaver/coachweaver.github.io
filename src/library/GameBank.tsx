import { useMemo, useState } from 'react'
import { NO_FILTER, filterGames, type GameFilter, type GameSort } from '../games/gameLogic'
import { asGame, useAllGames, type CrewGame } from '../games/crewGames'
import { UpvoteButton } from '../games/UpvoteButton'
import { useUpvotes } from '../games/upvotes'
import { useGameUses } from '../games/usage'
import { usePeople } from '../events/data'
import { SpeedBanner } from '../speed/SpeedBanner'

// Kept for the visit, so going back from a game keeps your search and sort.
let saved: GameFilter = NO_FILTER

const SORTS: [GameSort, string][] = [
  ['az', 'A to Z'],
  ['votes', 'Upvotes'],
  ['used', 'Uses'],
]

const usedText = (n: number) => (n === 0 ? 'Not used yet' : n === 1 ? 'Used once' : `Used ${n} times`)

// Every game in the Game Bank, to browse at a meeting or while planning. Anyone in the club can
// add one. It waits in Drafts until an officer or sponsor approves it.
export function GameBank({ uid }: { uid: string }) {
  const { status, games, crew } = useAllGames()
  const votes = useUpvotes(uid)
  const uses = useGameUses()
  const people = usePeople()
  const [f, setF] = useState<GameFilter>(saved)
  const counts = useMemo(() => ({ votes: votes.tally, uses: uses.counts, mine: votes.mine }), [votes, uses])
  const results = useMemo(() => filterGames(games, f, counts), [games, f, counts])
  const drafts = crew.filter((c) => c.status === 'draft').sort((a, b) => a.title.localeCompare(b.title))
  const set = (patch: Partial<GameFilter>) => {
    saved = { ...f, ...patch }
    setF(saved)
  }

  if (status === 'loading') return null
  if (status === 'error') return <p className="error" role="alert">The Game Bank didn’t load. Check your connection, then reload.</p>

  return (
    <div className="stack">
      <SpeedBanner />
      <a className="button add-game" href="#/library/games/new">
        <svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true">
          <path d="M10 4v12M4 10h12" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
        </svg>
        Add a game
      </a>

      {drafts.length > 0 && <Drafts drafts={drafts} name={people.name} />}

      {games.length === 0 ? (
        <section className="empty">
          <h2 className="empty-title">No games yet</h2>
          <p className="empty-text">The Game Bank holds every game the club can run. Add the first one, and an officer approves it.</p>
        </section>
      ) : (
        <>
          <div className="field">
            <label className="field-label" htmlFor="bank-search">Search games</label>
            <input id="bank-search" className="input" type="search" value={f.search} onChange={(e) => set({ search: e.target.value })} placeholder="e.g. relay, balloons, teachers" autoComplete="off" />
          </div>
          <fieldset className="choices">
            <legend>Sort</legend>
            <div className="segmented">
              {SORTS.map(([value, label]) => (
                <label key={value} className="chip">
                  <input type="radio" name="bank-sort" checked={f.sort === value} onChange={() => set({ sort: value })} />
                  <span>{label}</span>
                </label>
              ))}
            </div>
          </fieldset>
          <div className="bank-count">
            <p className="hint" aria-live="polite">
              {results.length === games.length ? `${games.length} games` : `${results.length} of ${games.length} games`}
            </p>
            <label className="mine-toggle">
              <input type="checkbox" checked={f.mine} onChange={(e) => set({ mine: e.target.checked })} />
              <span>Only my upvotes</span>
            </label>
          </div>

          {results.length === 0 ? (
            <div className="empty compact">
              <p className="empty-text">{f.mine && !f.search ? 'You haven’t upvoted any games yet. Tap the arrow beside a game you’d run again.' : 'No games match that search.'}</p>
              <button className="button secondary" onClick={() => set(NO_FILTER)}>
                Show every game
              </button>
            </div>
          ) : (
            <ul className="game-list">
              {results.map((g) => (
                <li key={g.id} className="game-row">
                  <a className="game-card" href={`#/library/games/${encodeURIComponent(g.id)}`}>
                    <span className="game-title">{g.title}</span>
                    <span className="game-hook">{g.oneLiner}</span>
                    <span className="game-meta">
                      {g.whoPlays}
                      <span className="game-used">{usedText(uses.counts.get(g.id) ?? 0)}</span>
                    </span>
                  </a>
                  <UpvoteButton count={votes.tally.get(g.id) ?? 0} on={votes.mine.has(g.id)} onToggle={() => votes.toggle(g.id)} title={g.title} />
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </div>
  )
}

// Games the crew added that wait for an officer or sponsor. Anyone can open one and help.
function Drafts({ drafts, name }: { drafts: CrewGame[]; name: (uid?: string | null) => string }) {
  return (
    <details className="drafts" open={drafts.length <= 3}>
      <summary>
        <span className="drafts-title">Drafts</span>
        <span className="drafts-count">{drafts.length} waiting for approval</span>
      </summary>
      <ul className="game-list">
        {drafts.map((d) => {
          const g = asGame(d)
          return (
            <li key={d.id}>
              <a className="game-card draft" href={`#/library/games/${encodeURIComponent(d.id)}`}>
                <span className="game-title">{g.title}</span>
                <span className="game-hook">{g.oneLiner}</span>
                <span className="game-meta">Added by {name(d.createdBy)}</span>
              </a>
            </li>
          )
        })}
      </ul>
    </details>
  )
}

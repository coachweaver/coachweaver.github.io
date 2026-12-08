import { useEffect, useMemo, useState } from 'react'
import { Sheet } from '../components/Sheet'
import type { Segment } from '../../shared/types'
import { filterGames, prefillFromGame, type Game, type GameFilter } from './gameLogic'
import { GameFace, HolidayTag } from './GameParts'
import { HolidayFilter } from './HolidayFilter'
import { useGames } from './useGames'

// Browse the Game Bank and pick a starting point for a game segment.
export function GamePicker({ open, onPick, onClose }: { open: boolean; minutes?: number; showNotes?: boolean; onPick: (patch: Partial<Segment>) => void; onClose: () => void }) {
  const { status, games } = useGames(open)
  const [f, setF] = useState<GameFilter>({ search: '', holiday: 'any' })
  const [chosen, setChosen] = useState<Game | null>(null)

  useEffect(() => {
    if (open) setChosen(null)
  }, [open])

  const results = useMemo(() => filterGames(games, f), [games, f])

  if (chosen) {
    return (
      <Sheet
        open={open}
        title={chosen.title}
        onClose={onClose}
        footer={
          <>
            <button
              className="button"
              onClick={() => {
                onPick(prefillFromGame(chosen))
                onClose()
              }}
            >
              Use this game
            </button>
            <button className="text-button" onClick={() => setChosen(null)}>
              Back to the list
            </button>
          </>
        }
      >
        <GameFace game={chosen} compact />
        <p className="hint">Using it fills in the title, the steps, how to win and who plays. Fit them to the gym and add supplies. The segment stays Not ready until you finish it.</p>
      </Sheet>
    )
  }

  return (
    <Sheet
      open={open}
      title="Game Bank"
      onClose={onClose}
      footer={
        <p className="hint" aria-live="polite">
          {status !== 'ready' ? 'Loading games…' : `${results.length} of ${games.length} games`}
        </p>
      }
    >
      {status === 'ready' && games.length === 0 ? (
        <p className="sheet-note">The Game Bank hasn’t been imported yet. A sponsor runs the import once, then every game shows here.</p>
      ) : (
        <>
          <div className="field">
            <label className="field-label" htmlFor="game-search">Search</label>
            <input id="game-search" className="input" type="search" value={f.search} onChange={(e) => setF({ ...f, search: e.target.value })} placeholder="e.g. relay, balloons, teachers" autoComplete="off" />
          </div>
          <HolidayFilter value={f.holiday} onChange={(holiday) => setF({ ...f, holiday })} name="pick" />
          {status === 'ready' && results.length === 0 ? (
            <p className="sheet-note">No games match. Try a different word.</p>
          ) : (
            <ul className="game-list">
              {results.map((g) => (
                <li key={g.id}>
                  <button className="game-card" onClick={() => setChosen(g)}>
                    <span className="game-title">{g.title}</span>
                    <span className="game-hook">{g.oneLiner}</span>
                    <span className="game-meta">
                      {g.whoPlays}
                      <HolidayTag seasonal={g.seasonal} />
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </Sheet>
  )
}

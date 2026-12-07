import { useEffect, useMemo, useState } from 'react'
import { doc, getDoc } from 'firebase/firestore'
import { db } from '../firebase'
import { Sheet } from '../components/Sheet'
import { useLiveDoc } from '../lib/useFirestore'
import { MAX_SUPPLIES, type Segment } from '../../shared/types'
import { cleanTitle, filterGames, prefillFromGame, type Game, type GameCard, type GameFilter } from './gameLogic'
import { GameDetail, metaLine, MoreGameFilters } from './GameParts'

const PAGE = 25

// Browse the Game Bank and pick a starting point for a game segment.
export function GamePicker({
  open,
  minutes,
  showNotes,
  onPick,
  onClose,
}: {
  open: boolean
  minutes?: number
  showNotes: boolean
  onPick: (patch: Partial<Segment>) => void
  onClose: () => void
}) {
  const index = useLiveDoc<{ cards: GameCard[]; count: number }>(open ? doc(db, 'meta', 'gamesIndex') : null, [open])
  const [f, setF] = useState<GameFilter>({ search: '', energy: '', prep: '', players: null, maxMinutes: null })
  const [fit, setFit] = useState(true)
  const [shown, setShown] = useState(PAGE)
  const [chosen, setChosen] = useState<Game | null>(null)
  const [loadingId, setLoadingId] = useState<string>()
  const [error, setError] = useState<string>()

  useEffect(() => {
    if (open) {
      setChosen(null)
      setError(undefined)
      setShown(PAGE)
      setFit(!!minutes)
    }
  }, [open, minutes])

  const cards = index.status === 'ready' ? index.data?.cards ?? [] : []
  const results = useMemo(() => filterGames(cards, { ...f, maxMinutes: fit && minutes ? minutes : null }), [cards, f, fit, minutes])

  async function openGame(id: string) {
    setLoadingId(id)
    setError(undefined)
    try {
      const snap = await getDoc(doc(db, 'games', id))
      if (!snap.exists()) throw new Error('missing')
      setChosen({ ...(snap.data() as Omit<Game, 'id'>), id })
    } catch {
      setError('That game didn’t load. Try again.')
    } finally {
      setLoadingId(undefined)
    }
  }

  const set = (patch: Partial<GameFilter>) => {
    setF({ ...f, ...patch })
    setShown(PAGE)
  }

  if (chosen) {
    return (
      <Sheet
        open={open}
        title={cleanTitle(chosen.title)}
        onClose={onClose}
        footer={
          <>
            <button
              className="button"
              onClick={() => {
                onPick(prefillFromGame(chosen, MAX_SUPPLIES))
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
        <GameDetail game={chosen} showNotes={showNotes} />
        <p className="hint">
          Using it fills in the title, the first 3 steps{chosen.supplies.length ? ', and the supplies' : ''}. Rewrite them for a gym full of people. The segment stays Not ready until you finish it.
        </p>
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
          {index.status !== 'ready' ? 'Loading games…' : `${results.length} of ${cards.length} games`}
        </p>
      }
    >
      {index.status === 'ready' && cards.length === 0 ? (
        <p className="sheet-note">The Game Bank hasn’t been imported yet. A sponsor runs the import once, then every game shows here.</p>
      ) : (
        <>
          <div className="field">
            <label className="field-label" htmlFor="game-search">Search</label>
            <input id="game-search" className="input" type="search" value={f.search} onChange={(e) => set({ search: e.target.value })} placeholder="Relay, balloons, trivia" autoComplete="off" />
          </div>
          {minutes ? (
            <label className="check">
              <input type="checkbox" checked={fit} onChange={(e) => { setFit(e.target.checked); setShown(PAGE) }} />
              <span>Only games that fit {minutes} min</span>
            </label>
          ) : (
            <p className="hint">Set the segment’s minutes to see only games that fit.</p>
          )}
          <MoreGameFilters f={f} set={set} name="pick" />

          {error && <p className="error" role="alert">{error}</p>}
          {index.status === 'ready' && results.length === 0 ? (
            <p className="sheet-note">
              No games match.{fit && minutes ? ' Most bank games run longer than a rally segment, so try turning off the minutes filter.' : ' Try fewer filters.'}
            </p>
          ) : (
            <ul className="game-list">
              {results.slice(0, shown).map((c) => (
                <li key={c.id}>
                  <button className="game-card" onClick={() => openGame(c.id)} disabled={!!loadingId} aria-busy={loadingId === c.id}>
                    <span className="game-title">{cleanTitle(c.title)}</span>
                    <span className="game-hook">{c.hook}</span>
                    <span className="game-meta">
                      {metaLine(c)}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
          {results.length > shown && (
            <button className="button secondary" onClick={() => setShown(shown + PAGE)}>
              Show {Math.min(PAGE, results.length - shown)} more
            </button>
          )}
        </>
      )}
    </Sheet>
  )
}

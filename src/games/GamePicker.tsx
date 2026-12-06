import { useEffect, useMemo, useState } from 'react'
import { doc, getDoc } from 'firebase/firestore'
import { db } from '../firebase'
import { Sheet } from '../components/Sheet'
import { useLiveDoc } from '../lib/useFirestore'
import { MAX_SUPPLIES, type Segment } from '../../shared/types'
import { cleanTitle, filterGames, prefillFromGame, type Game, type GameCard, type GameFilter, type Level } from './gameLogic'

const LEVELS: Level[] = ['low', 'medium', 'high']
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)
const PAGE = 25

function players(c: Pick<GameCard, 'playersMin' | 'playersMax'>) {
  if (c.playersMin && c.playersMax) return `${c.playersMin} to ${c.playersMax} players`
  if (c.playersMin) return `${c.playersMin}+ players`
  if (c.playersMax) return `Up to ${c.playersMax} players`
  return 'Any number of players'
}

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
        <p className="sheet-note">{chosen.hook || chosen.summary}</p>
        <p className="hint">
          {[players(chosen), chosen.durationMin ? `${chosen.durationMin} min` : null, chosen.energy ? `${cap(chosen.energy)} energy` : null, chosen.prepEffort ? `${cap(chosen.prepEffort)} prep` : null]
            .filter(Boolean)
            .join(' · ')}
        </p>
        {showNotes && chosen.notes && (
          <div className="game-notes" role="note">
            <strong>Check before you use it</strong>
            <p>{chosen.notes}</p>
          </div>
        )}
        {chosen.instructions.length > 0 && (
          <div className="game-block">
            <h3>How it’s played</h3>
            <ol className="steps">
              {chosen.instructions.map((s, i) => (
                <li key={i}>{s}</li>
              ))}
            </ol>
          </div>
        )}
        {chosen.supplies.length > 0 && (
          <div className="game-block">
            <h3>Supplies</h3>
            <ul className="steps">
              {chosen.supplies.map((s, i) => (
                <li key={i}>{s}</li>
              ))}
            </ul>
          </div>
        )}
        {chosen.url && (
          <a className="text-button" href={chosen.url} target="_blank" rel="noreferrer">
            Open the full write-up
          </a>
        )}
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
          <details className="more filters" open={!!(f.energy || f.prep || f.players)}>
            <summary>More filters{[f.energy, f.prep, f.players].filter(Boolean).length ? ` (${[f.energy, f.prep, f.players].filter(Boolean).length} on)` : ''}</summary>
          <fieldset className="choices">
            <legend>Energy</legend>
            <div className="chips" style={{ gridTemplateColumns: 'repeat(4, minmax(0, 1fr))' }}>
              {(['', ...LEVELS] as const).map((l) => (
                <label key={l || 'any'} className="chip">
                  <input type="radio" name="game-energy" checked={f.energy === l} onChange={() => set({ energy: l })} />
                  <span>{l ? cap(l) : 'Any'}</span>
                </label>
              ))}
            </div>
          </fieldset>
          <fieldset className="choices">
            <legend>Prep, at most</legend>
            <div className="chips" style={{ gridTemplateColumns: 'repeat(4, minmax(0, 1fr))' }}>
              {(['', ...LEVELS] as const).map((l) => (
                <label key={l || 'any'} className="chip">
                  <input type="radio" name="game-prep" checked={f.prep === l} onChange={() => set({ prep: l })} />
                  <span>{l ? cap(l) : 'Any'}</span>
                </label>
              ))}
            </div>
          </fieldset>
          <div className="field">
            <label className="field-label" htmlFor="game-players">Players on the floor</label>
            <div className="num-row">
              <input
                id="game-players"
                className="input num"
                inputMode="numeric"
                pattern="[0-9]*"
                value={f.players ?? ''}
                onChange={(e) => set({ players: /^\d+$/.test(e.target.value) ? Number(e.target.value) : null })}
              />
              <span className="suffix">players</span>
            </div>
          </div>
          </details>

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
                      {[c.durationMin ? `${c.durationMin} min` : null, c.energy ? `${cap(c.energy)} energy` : null, c.prepEffort ? `${cap(c.prepEffort)} prep` : null, players(c)].filter(Boolean).join(' · ')}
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

// Pieces shared by the Game Bank page in the Library and the picker on a game segment.
import type { Game, GameCard, GameFilter, Level } from './gameLogic'

export const LEVELS: Level[] = ['low', 'medium', 'high']
export const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)

export function players(c: Pick<GameCard, 'playersMin' | 'playersMax'>) {
  if (c.playersMin && c.playersMax) return `${c.playersMin} to ${c.playersMax} players`
  if (c.playersMin) return `${c.playersMin}+ players`
  if (c.playersMax) return `Up to ${c.playersMax} players`
  return 'Any number of players'
}

export function metaLine(c: Pick<GameCard, 'playersMin' | 'playersMax' | 'durationMin' | 'energy' | 'prepEffort'>) {
  return [c.durationMin ? `${c.durationMin} min` : null, c.energy ? `${cap(c.energy)} energy` : null, c.prepEffort ? `${cap(c.prepEffort)} prep` : null, players(c)]
    .filter(Boolean)
    .join(' · ')
}

// The energy, prep and players filters, folded away until someone needs them.
export function MoreGameFilters({ f, set, name }: { f: GameFilter; set: (patch: Partial<GameFilter>) => void; name: string }) {
  const on = [f.energy, f.prep, f.players].filter(Boolean).length
  return (
    <details className="more filters" open={on > 0}>
      <summary>More filters{on ? ` (${on} on)` : ''}</summary>
      <fieldset className="choices">
        <legend>Energy</legend>
        <div className="chips cols-4">
          {(['', ...LEVELS] as const).map((l) => (
            <label key={l || 'any'} className="chip">
              <input type="radio" name={`${name}-energy`} checked={f.energy === l} onChange={() => set({ energy: l })} />
              <span>{l ? cap(l) : 'Any'}</span>
            </label>
          ))}
        </div>
      </fieldset>
      <fieldset className="choices">
        <legend>Prep, at most</legend>
        <div className="chips cols-4">
          {(['', ...LEVELS] as const).map((l) => (
            <label key={l || 'any'} className="chip">
              <input type="radio" name={`${name}-prep`} checked={f.prep === l} onChange={() => set({ prep: l })} />
              <span>{l ? cap(l) : 'Any'}</span>
            </label>
          ))}
        </div>
      </fieldset>
      <div className="field">
        <label className="field-label" htmlFor={`${name}-players`}>Players on the floor</label>
        <div className="num-row">
          <input
            id={`${name}-players`}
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
  )
}

// One game in full: the pitch, the facts, the steps and the supplies.
export function GameDetail({ game, showNotes }: { game: Game; showNotes: boolean }) {
  return (
    <>
      <p className="sheet-note">{game.hook || game.summary}</p>
      <p className="hint">{metaLine(game)}</p>
      {showNotes && game.notes && (
        <div className="game-notes" role="note">
          <strong>Check before you use it</strong>
          <p>{game.notes}</p>
        </div>
      )}
      {game.instructions.length > 0 && (
        <div className="game-block">
          <h3>How it’s played</h3>
          <ol className="steps">
            {game.instructions.map((s, i) => (
              <li key={i}>{s}</li>
            ))}
          </ol>
        </div>
      )}
      {game.supplies.length > 0 && (
        <div className="game-block">
          <h3>Supplies</h3>
          <ul className="steps">
            {game.supplies.map((s, i) => (
              <li key={i}>{s}</li>
            ))}
          </ul>
        </div>
      )}
      {game.url && (
        <a className="text-button" href={game.url} target="_blank" rel="noreferrer">
          Open the full write-up
        </a>
      )}
    </>
  )
}

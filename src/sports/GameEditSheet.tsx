import { useEffect, useState } from 'react'
import { addDoc, collection, deleteDoc, doc, serverTimestamp, setDoc } from 'firebase/firestore'
import { db } from '../firebase'
import { Sheet } from '../components/Sheet'
import { useLiveDoc } from '../lib/useFirestore'
import { checkDraft, draftFrom, editDocId, feeText, gameFrom, STATUS_WORDS, type GameDraft, type GameStatus, type ShownGame } from './edits'
import { dayToSave, THEME_MAX, THEME_NOTE_MAX, type SportsDay } from './days'

const longDay = (date: string) => new Date(`${date}T12:00:00Z`).toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric', timeZone: 'UTC' })

const LEVELS: GameDraft['team'][] = ['', 'JV', 'Varsity', 'JV & Varsity']
const STATUSES: GameStatus[] = ['scheduled', 'canceled', 'postponed', 'hidden']

// Officers and sponsors fix a game or add one. The twice-daily sync never overwrites this.
// `game` is the game being edited, or 'new' to add one. The form has four parts, each marked
// with its own lane colour: the game, where it is, the game day (theme, its description and the
// entry fee, shared by every game that date, so it sits on its own tinted panel), and status.
export function GameEditSheet({
  game,
  sports,
  uid,
  gamesOn,
  onClose,
}: {
  game: ShownGame | 'new' | null
  sports: string[]
  uid: string
  gamesOn: (date: string) => number
  onClose: () => void
}) {
  const isNew = game === 'new'
  const g = game && game !== 'new' ? game : null
  const [d, setD] = useState<GameDraft>(draftFrom(g))
  const [tried, setTried] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string>()
  // The game day belongs to the date, so a change is kept with the date it was made for.
  const [dayEdit, setDayEdit] = useState<{ date: string; theme: string; note: string; fee: string } | null>(null)
  const validDate = /^\d{4}-\d{2}-\d{2}$/.test(d.date) ? d.date : ''
  const day = useLiveDoc<SportsDay>(validDate ? doc(db, 'sportsDays', validDate) : null, [validDate])
  const saved = validDate && day.status === 'ready' ? day.data : null
  const mine = dayEdit?.date === validDate ? dayEdit : null
  const theme = mine ? mine.theme : (saved?.theme ?? '')
  const note = mine ? mine.note : (saved?.themeNote ?? '')
  const fee = mine ? mine.fee : (saved?.fee ?? '')
  const setDay = (p: { theme?: string; note?: string; fee?: string }) => setDayEdit({ date: validDate, theme, note, fee, ...p })
  useEffect(() => {
    setD(draftFrom(g))
    setDayEdit(null)
    setTried(false)
    setError(undefined)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [game])
  const problems = checkDraft(d)
  const set = (p: Partial<GameDraft>) => setD({ ...d, ...p })

  async function run(work: () => Promise<unknown>, failure: string) {
    setBusy(true)
    setError(undefined)
    try {
      await work()
      onClose()
    } catch {
      setError(failure)
    } finally {
      setBusy(false)
    }
  }

  function save() {
    setTried(true)
    if (problems.length > 0) return
    const base = { game: gameFrom(d, g), status: d.status, editedBy: uid, editedAt: serverTimestamp() }
    const gameChanged = isNew || JSON.stringify(d) !== JSON.stringify(draftFrom(g))
    const next = dayToSave(theme, note, fee)
    const dayChanged = !!mine && JSON.stringify(next) !== JSON.stringify(saved ? dayToSave(saved.theme ?? '', saved.themeNote ?? '', saved.fee ?? '') : null)
    void run(async () => {
      if (dayChanged) {
        const ref = doc(db, 'sportsDays', validDate)
        await (next ? setDoc(ref, { ...next, editedBy: uid, editedAt: serverTimestamp() }) : deleteDoc(ref))
      }
      if (!gameChanged) return
      if (isNew) return addDoc(collection(db, 'sportsEdits'), { ...base, replaces: null })
      if (!g) return
      if (g.source === 'added') return setDoc(doc(db, 'sportsEdits', g.editId!), { ...base, replaces: null })
      return setDoc(doc(db, 'sportsEdits', g.editId ?? editDocId(g.baseKey)), { ...base, replaces: g.baseKey })
    }, 'The game didn’t save. Check your connection and try again.')
  }

  const remove = () => g?.editId && run(() => deleteDoc(doc(db, 'sportsEdits', g.editId!)), 'That didn’t go through. Check your connection and try again.')

  return (
    <Sheet
      open={game !== null}
      title={isNew ? 'Add a game' : 'Edit game'}
      onClose={onClose}
      busy={busy}
      footer={
        <>
          {tried && problems.length > 0 && (
            <ul className="problems" role="alert">
              {problems.map((p) => (
                <li key={p}>{p}</li>
              ))}
            </ul>
          )}
          {error && <p className="error" role="alert">{error}</p>}
          <button className="button" onClick={save} disabled={busy} aria-busy={busy}>
            {busy ? 'Saving…' : isNew ? 'Add game' : 'Save game'}
          </button>
          {g?.source === 'edited' && (
            <button className="text-button" onClick={remove} disabled={busy}>
              Undo my edit and use the athletic director’s version
            </button>
          )}
          {g?.source === 'added' && (
            <button className="text-button danger" onClick={remove} disabled={busy}>
              Delete this game
            </button>
          )}
        </>
      }
    >
      <p className="hint">{isNew ? 'For a game the athletic director’s schedule doesn’t have.' : 'Your changes stay when the schedule updates.'}</p>

      <section className="form-section game" aria-labelledby="ge-game">
        <h3 id="ge-game" className="form-section-title">The game</h3>
        <label className="field">
          <span className="field-label">Sport</span>
          <input className="input" list="sport-names" value={d.sport} onChange={(e) => set({ sport: e.target.value })} autoComplete="off" />
          <datalist id="sport-names">
            {sports.map((x) => (
              <option key={x} value={x} />
            ))}
          </datalist>
        </label>
        <label className="field">
          <span className="field-label">Opponent or meet</span>
          <input className="input" value={d.opponent} onChange={(e) => set({ opponent: e.target.value })} autoComplete="off" />
        </label>
        <div className="field-row">
          <label className="field">
            <span className="field-label">Date</span>
            <input className="input" type="date" value={d.date} onChange={(e) => set({ date: e.target.value })} />
          </label>
          <label className="field">
            <span className="field-label">
              Time <span className="optional">Optional</span>
            </span>
            <input className="input" type="time" value={d.time} onChange={(e) => set({ time: e.target.value })} />
          </label>
        </div>
        <fieldset className="choices">
          <legend>Level</legend>
          <div className="chips cols-4 levels">
            {LEVELS.map((l) => (
              <label key={l || 'none'} className="chip">
                <input type="radio" name="game-level" checked={d.team === l} onChange={() => set({ team: l })} />
                <span>{l === 'JV & Varsity' ? 'Both' : l || 'None'}</span>
              </label>
            ))}
          </div>
          {d.team === 'JV & Varsity' && <p className="hint">Shows as JV 5:00 PM and Varsity 7:30 PM.</p>}
        </fieldset>
      </section>

      <section className="form-section where" aria-labelledby="ge-where">
        <h3 id="ge-where" className="form-section-title">Where</h3>
        <div className="segmented" role="radiogroup" aria-label="Home, away or neutral">
          {(['Home', 'Away', 'Neutral'] as const).map((h) => (
            <label key={h} className="chip">
              <input type="radio" name="game-where" checked={d.homeAway === h} onChange={() => set({ homeAway: h, venue: h === 'Home' ? 'GMC' : d.venue === 'GMC' ? '' : d.venue })} />
              <span>{h}</span>
            </label>
          ))}
        </div>
        <label className="field">
          <span className="field-label">Gym or place</span>
          <input className="input" value={d.venue} onChange={(e) => set({ venue: e.target.value })} autoComplete="off" placeholder={d.homeAway === 'Home' ? 'e.g. GMC' : 'e.g. Landrum'} />
        </label>
      </section>

      <section className="form-section theme" aria-labelledby="ge-theme">
        <h3 id="ge-theme" className="form-section-title">Game day</h3>
        <p className="hint">
          {validDate
            ? (() => {
                // This game counts once, whether or not it's on this date yet.
                const n = gamesOn(validDate) + (g?.date === validDate ? 0 : 1)
                return n > 1 ? `Shows on all ${n} games on ${longDay(validDate)}.` : `Shows on every game on ${longDay(validDate)}.`
              })()
            : 'Pick the date first. The theme and fee go with the day.'}
        </p>
        <label className="field">
          <span className="field-label">
            Theme <span className="optional">Optional</span>
          </span>
          <input className="input" value={theme} maxLength={THEME_MAX} disabled={!validDate} onChange={(e) => setDay({ theme: e.target.value })} autoComplete="off" placeholder="e.g. Camo out" />
        </label>
        <label className="field">
          <span className="field-label">
            What it means <span className="optional">Optional</span>
          </span>
          <textarea
            className="input textarea"
            value={note}
            maxLength={THEME_NOTE_MAX}
            disabled={!validDate || !theme.trim()}
            onChange={(e) => setDay({ note: e.target.value })}
            placeholder="e.g. Wear camo or hunting orange. Face paint welcome."
          />
          <span className="hint">People tap the theme on the schedule to read this.</span>
        </label>
        <label className="field">
          <span className="field-label">
            Entry fee <span className="optional">Optional</span>
          </span>
          <input
            className="input"
            value={fee}
            maxLength={20}
            disabled={!validDate}
            onChange={(e) => setDay({ fee: e.target.value })}
            onBlur={() => setDay({ fee: feeText(fee) })}
            autoComplete="off"
            placeholder="e.g. $5 or Free"
          />
        </label>
      </section>

      <section className="form-section status" aria-labelledby="ge-status">
        <h3 id="ge-status" className="form-section-title">Status</h3>
        <div className="chips" role="radiogroup" aria-labelledby="ge-status">
          {STATUSES.map((x) => (
            <label key={x} className="chip">
              <input type="radio" name="game-status" checked={d.status === x} onChange={() => set({ status: x })} />
              <span>{STATUS_WORDS[x]}</span>
            </label>
          ))}
        </div>
        {d.status === 'hidden' && <p className="hint">Hidden games show only to officers and sponsors.</p>}
      </section>
    </Sheet>
  )
}

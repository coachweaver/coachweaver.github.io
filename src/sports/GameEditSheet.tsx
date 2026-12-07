import { useEffect, useState } from 'react'
import { addDoc, collection, deleteDoc, doc, serverTimestamp, setDoc } from 'firebase/firestore'
import { db } from '../firebase'
import { Sheet } from '../components/Sheet'
import { checkDraft, draftFrom, editDocId, gameFrom, STATUS_WORDS, type GameDraft, type GameStatus, type ShownGame } from './edits'

const LEVELS: GameDraft['team'][] = ['', 'JV', 'Varsity', 'JV & Varsity']
const STATUSES: GameStatus[] = ['scheduled', 'canceled', 'postponed', 'hidden']

// Officers and sponsors fix a game or add one. The twice-daily sync never overwrites this.
// `game` is the game being edited, or 'new' to add one.
export function GameEditSheet({ game, sports, uid, onClose }: { game: ShownGame | 'new' | null; sports: string[]; uid: string; onClose: () => void }) {
  const isNew = game === 'new'
  const g = game && game !== 'new' ? game : null
  const [d, setD] = useState<GameDraft>(draftFrom(g))
  const [tried, setTried] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string>()
  useEffect(() => {
    setD(draftFrom(g))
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
    void run(async () => {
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
      <label className="field">
        <span className="field-label">Sport</span>
        <input className="input" list="sport-names" value={d.sport} onChange={(e) => set({ sport: e.target.value })} autoComplete="off" />
        <datalist id="sport-names">
          {sports.map((s) => (
            <option key={s} value={s} />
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
          <span className="field-label">Time (optional)</span>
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
      <fieldset className="choices">
        <legend>Where</legend>
        <div className="segmented">
          {(['Home', 'Away', 'Neutral'] as const).map((h) => (
            <label key={h} className="chip">
              <input type="radio" name="game-where" checked={d.homeAway === h} onChange={() => set({ homeAway: h, venue: h === 'Home' ? 'GMC' : d.venue === 'GMC' ? '' : d.venue })} />
              <span>{h}</span>
            </label>
          ))}
        </div>
      </fieldset>
      <label className="field">
        <span className="field-label">Gym or place</span>
        <input className="input" value={d.venue} onChange={(e) => set({ venue: e.target.value })} autoComplete="off" placeholder={d.homeAway === 'Home' ? 'GMC' : 'Landrum'} />
      </label>
      <fieldset className="choices">
        <legend>Status</legend>
        <div className="chips">
          {STATUSES.map((s) => (
            <label key={s} className="chip">
              <input type="radio" name="game-status" checked={d.status === s} onChange={() => set({ status: s })} />
              <span>{STATUS_WORDS[s]}</span>
            </label>
          ))}
        </div>
        {d.status === 'hidden' && <p className="hint">Hidden games show only to officers and sponsors.</p>}
      </fieldset>
    </Sheet>
  )
}

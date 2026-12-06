import { useState } from 'react'
import { addDoc, collection, serverTimestamp } from 'firebase/firestore'
import { db } from '../firebase'
import { Sheet } from '../components/Sheet'
import { useSettings } from '../settings/useSettings'
import { go } from '../shell/useRoute'
import { checkNewEvent, newEventDoc, type NewEventDraft } from './newEvent'
import type { EventType } from '../../shared/types'

const blank: NewEventDraft = { type: 'pepRally', title: '', date: '', startTime: '', theme: '', goals: [''], sport: '' }

export function NewEventSheet({ open, onClose, uid }: { open: boolean; onClose: () => void; uid: string }) {
  const settings = useSettings()
  const [d, setD] = useState<NewEventDraft>(blank)
  const [tried, setTried] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string>()
  const sports = settings.status === 'ready' ? Object.keys(settings.settings.eventTypes.homeGame.phaseDefaultsBySport).sort() : []
  const problems = checkNewEvent(d)

  function close() {
    setD(blank)
    setTried(false)
    setError(undefined)
    onClose()
  }

  async function create() {
    setTried(true)
    if (problems.length > 0 || settings.status !== 'ready') return
    setBusy(true)
    setError(undefined)
    try {
      const boxes = d.type === 'homeGame' ? settings.settings.eventTypes.homeGame.phaseDefaultsBySport[d.sport] : undefined
      const ref = await addDoc(collection(db, 'events'), { ...newEventDoc(d, boxes, uid), createdAt: serverTimestamp() })
      close()
      go(`events/${ref.id}`)
    } catch {
      setError('The event didn’t save. Check your connection and try again.')
    } finally {
      setBusy(false)
    }
  }

  const set = (patch: Partial<NewEventDraft>) => setD({ ...d, ...patch })

  return (
    <Sheet
      open={open}
      title="New event"
      onClose={close}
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
          {error && (
            <p className="error" role="alert">
              {error}
            </p>
          )}
          <button className="button" onClick={create} disabled={busy} aria-busy={busy}>
            {busy ? 'Creating…' : 'Create event'}
          </button>
        </>
      }
    >
      <fieldset className="choices">
        <legend>Type</legend>
        <div className="chips two">
          {(['pepRally', 'homeGame'] as EventType[]).map((t) => (
            <label key={t} className="chip">
              <input type="radio" name="event-type" checked={d.type === t} onChange={() => set({ type: t })} />
              <span>{t === 'pepRally' ? 'Pep rally' : 'Home game'}</span>
            </label>
          ))}
        </div>
      </fieldset>

      {d.type === 'homeGame' && (
        <fieldset className="choices">
          <legend>Sport</legend>
          <div className="chips">
            {sports.map((s) => (
              <label key={s} className="chip">
                <input type="radio" name="event-sport" checked={d.sport === s} onChange={() => set({ sport: s })} />
                <span>{s}</span>
              </label>
            ))}
          </div>
          <p className="hint">Sets the starting minutes for each part of the game. You can change them on the event.</p>
        </fieldset>
      )}

      <label className="field">
        <span className="field-label">Title</span>
        <input
          className="input"
          value={d.title}
          onChange={(e) => set({ title: e.target.value })}
          placeholder={d.type === 'pepRally' ? 'Homecoming pep rally' : 'Senior night'}
          autoComplete="off"
        />
      </label>

      <div className="field-row">
        <label className="field">
          <span className="field-label">Date</span>
          <input className="input" type="date" value={d.date} onChange={(e) => set({ date: e.target.value })} />
        </label>
        <label className="field">
          <span className="field-label">Start time (optional)</span>
          <input className="input" type="time" value={d.startTime} onChange={(e) => set({ startTime: e.target.value })} />
        </label>
      </div>

      <label className="field">
        <span className="field-label">Theme (optional)</span>
        <input className="input" value={d.theme} onChange={(e) => set({ theme: e.target.value })} autoComplete="off" />
      </label>

      <fieldset className="choices">
        <legend>Goals (1 to 3)</legend>
        <p className="hint">What should the crowd feel or do? The coach plans every question from these.</p>
        {d.goals.map((g, i) => (
          <div key={i} className="goal-row">
            <label className="visually-hidden" htmlFor={`goal-${i}`}>
              Goal {i + 1}
            </label>
            <input
              id={`goal-${i}`}
              className="input"
              value={g}
              onChange={(e) => set({ goals: d.goals.map((x, j) => (j === i ? e.target.value : x)) })}
              placeholder={i === 0 ? 'Every grade cheers at least once' : ''}
              autoComplete="off"
            />
            {d.goals.length > 1 && (
              <button className="text-button" onClick={() => set({ goals: d.goals.filter((_, j) => j !== i) })}>
                Remove
              </button>
            )}
          </div>
        ))}
        {d.goals.length < 3 && (
          <button className="text-button add" onClick={() => set({ goals: [...d.goals, ''] })}>
            Add a goal
          </button>
        )}
      </fieldset>
    </Sheet>
  )
}

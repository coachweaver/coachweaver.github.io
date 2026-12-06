import { useState } from 'react'
import { deleteDoc, doc, serverTimestamp, updateDoc } from 'firebase/firestore'
import { db } from '../firebase'
import { ConfirmSheet } from '../components/ConfirmSheet'
import { formatEventDate, formatTime } from '../lib/dates'
import { NumberField, TextField } from '../settings/fields'
import { SettingsSection } from '../settings/SettingsSection'
import { useMode } from '../shell/ModeContext'
import { go } from '../shell/useRoute'
import { PHASES, type Phase, type PlanEvent } from '../../shared/types'

type Draft = { title: string; date: string; startTime: string; theme: string; goals: string[]; phaseBoxes?: Record<Phase, number> }

function checkDraft(d: Draft): string[] {
  const p: string[] = []
  if (!d.title.trim()) p.push('Give the event a title.')
  if (!/^\d{4}-\d{2}-\d{2}$/.test(d.date)) p.push('Pick the event date.')
  const goals = d.goals.map((g) => g.trim()).filter(Boolean)
  if (goals.length === 0) p.push('Keep at least one goal.')
  if (d.phaseBoxes && PHASES.some((ph) => !Number.isInteger(d.phaseBoxes![ph]) || d.phaseBoxes![ph] < 0 || d.phaseBoxes![ph] > 60)) {
    p.push('Each time box must be 0 to 60 minutes.')
  }
  return p
}

export function EventDetails({ event }: { event: PlanEvent & { id: string } }) {
  const mode = useMode()
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const value: Draft = {
    title: event.title,
    date: event.date,
    startTime: event.startTime ?? '',
    theme: event.theme ?? '',
    goals: event.goals.length ? event.goals : [''],
    ...(event.type === 'homeGame' ? { phaseBoxes: event.phaseBoxes ?? { Pregame: 0, Breaks: 0, Halftime: 0, Postgame: 0 } } : {}),
  }

  return (
    <>
      <SettingsSection<Draft>
        title="Event details"
        value={value}
        canEdit={mode.can('editPlan') && event.status !== 'Locked'}
        check={checkDraft}
        onSave={(d) =>
          updateDoc(doc(db, 'events', event.id), {
            title: d.title.trim(),
            date: d.date,
            startTime: d.startTime,
            theme: d.theme.trim(),
            goals: d.goals.map((g) => g.trim()).filter(Boolean),
            ...(d.phaseBoxes ? { phaseBoxes: d.phaseBoxes } : {}),
            updatedAt: serverTimestamp(),
          })
        }
        view={(v) => (
          <>
            <dl className="facts">
              <div>
                <dt>When</dt>
                <dd>
                  {formatEventDate(v.date, true)}
                  {v.startTime ? ` at ${formatTime(v.startTime)}` : ''}
                </dd>
              </div>
              <div>
                <dt>Theme</dt>
                <dd>{v.theme || <span className="muted">No theme yet. Set one by kickoff.</span>}</dd>
              </div>
              <div>
                <dt>Goals</dt>
                <dd>
                  <ol className="goals">
                    {v.goals.filter(Boolean).map((g, i) => (
                      <li key={i}>{g}</li>
                    ))}
                  </ol>
                </dd>
              </div>
            </dl>
            {v.phaseBoxes && (
              <ul className="rows">
                {PHASES.map((p) => (
                  <li key={p}>
                    <span>{p}</span>
                    <span className="row-value">{v.phaseBoxes![p]} min</span>
                  </li>
                ))}
              </ul>
            )}
          </>
        )}
        edit={(d, set) => (
          <>
            <TextField label="Title" value={d.title} onChange={(title) => set({ ...d, title })} />
            <div className="field-row">
              <label className="field">
                <span className="field-label">Date</span>
                <input className="input" type="date" value={d.date} onChange={(e) => set({ ...d, date: e.target.value })} />
              </label>
              <label className="field">
                <span className="field-label">Start time</span>
                <input className="input" type="time" value={d.startTime} onChange={(e) => set({ ...d, startTime: e.target.value })} />
              </label>
            </div>
            <p className="hint">Changing the date moves every milestone with it.</p>
            <TextField label="Theme" value={d.theme} onChange={(theme) => set({ ...d, theme })} />
            <fieldset className="choices">
              <legend>Goals (1 to 3)</legend>
              {d.goals.map((g, i) => (
                <div key={i} className="goal-row">
                  <TextField
                    label={`Goal ${i + 1}`}
                    hideLabel
                    value={g}
                    onChange={(v) => set({ ...d, goals: d.goals.map((x, j) => (j === i ? v : x)) })}
                  />
                  {d.goals.length > 1 && (
                    <button className="text-button" onClick={() => set({ ...d, goals: d.goals.filter((_, j) => j !== i) })}>
                      Remove
                    </button>
                  )}
                </div>
              ))}
              {d.goals.length < 3 && (
                <button className="text-button add" onClick={() => set({ ...d, goals: [...d.goals, ''] })}>
                  Add a goal
                </button>
              )}
            </fieldset>
            {d.phaseBoxes && (
              <fieldset className="choices">
                <legend>Time boxes</legend>
                <div className="num-grid">
                  {PHASES.map((p) => (
                    <NumberField
                      key={p}
                      label={p}
                      suffix="min"
                      value={d.phaseBoxes![p]}
                      onChange={(n) => set({ ...d, phaseBoxes: { ...d.phaseBoxes!, [p]: n } })}
                    />
                  ))}
                </div>
              </fieldset>
            )}
          </>
        )}
      />

      {mode.can('signOff') && (
        <button className="text-button danger" onClick={() => setConfirmDelete(true)}>
          Delete this event
        </button>
      )}
      <ConfirmSheet
        open={confirmDelete}
        title={`Delete ${event.title}?`}
        confirmLabel="Delete event"
        busy={deleting}
        onCancel={() => setConfirmDelete(false)}
        onConfirm={async () => {
          setDeleting(true)
          await deleteDoc(doc(db, 'events', event.id))
          setDeleting(false)
          setConfirmDelete(false)
          go('events')
        }}
      >
        <p>This removes the event and every segment, task, partner and milestone in it. It can’t be undone.</p>
      </ConfirmSheet>
    </>
  )
}

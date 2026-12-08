import { useState } from 'react'
import { doc, serverTimestamp, writeBatch } from 'firebase/firestore'
import { db } from '../firebase'
import { ConfirmSheet } from '../components/ConfirmSheet'
import type { Milestone } from '../events/data'
import { formatEventDate, formatTime } from '../lib/dates'
import type { LogisticsBlock } from '../lib/settingsDefaults'
import { clock } from '../rehearsal/timing'
import { TYPE_LABELS } from '../segments/segmentWrites'
import { TypeIcon } from '../segments/TypeIcon'
import { useMode } from '../shell/ModeContext'
import { PHASES, type PlanEvent, type Segment } from '../../shared/types'
import { clockAt, pepRallyRows, type RunRow } from './runRows'

type Seg = Segment & { id: string }

function details(s: Seg, name: (uid?: string | null) => string): [string, string][] {
  const out: [string, string][] = []
  const add = (k: string, v?: string | null) => v && out.push([k, v])
  if (s.type === 'game') {
    add('Players', s.players)
    add('Win', s.winCondition)
    add('Supplies', s.suppliesNone ? 'None' : (s.supplies ?? []).map((x) => `${x.item}${x.qty > 1 ? ` ×${x.qty}` : ''}${x.bringerUid ? ` (${name(x.bringerUid)})` : ''}`).join(', '))
    add('Setup and reset', name(s.setupResetOwnerUid))
    add('Song', s.songNone ? 'None' : s.songLink ? 'Yes' : '')
  }
  if (s.type === 'hype') {
    add('Performers', s.performers)
    add('Start cue', s.startCue)
    add('Media', s.mediaNone ? 'None' : s.mediaLink ? 'Yes' : '')
  }
  if (s.type === 'recognition') {
    add('Honoring', s.honorees)
    add('Presenter', name(s.presenterUid))
    add('Walk-up', s.walkupNone ? 'None' : s.walkupLink ? 'Yes' : '')
  }
  if (s.type === 'info') {
    add('Speaker', s.speaker)
    add('Message', s.keyMessage)
  }
  add('Crowd', [s.crowdRole && s.crowdRole[0].toUpperCase() + s.crowdRole.slice(1), s.crowdAction].filter(Boolean).join(': '))
  add('Then', s.transitionOut)
  return out
}

function SegRow({ s, number, time, name }: { s: Seg; number: number; time?: string; name: (uid?: string | null) => string }) {
  return (
    <li className={`rs-row t-${s.type}`}>
      <div className="rs-head">
        {time && <span className="rs-time">{time}</span>}
        <span className="rs-title">
          {number}. {s.title || 'Untitled segment'} <span className="rs-type"><TypeIcon type={s.type} size={13} />{s.type === 'hype' ? 'Hype' : TYPE_LABELS[s.type]}</span>
        </span>
        <span className="rs-min">
          {s.minutes ?? 0} min
          {typeof s.rehearsalActualSec === 'number' && <span className="rs-actual"> (ran {clock(s.rehearsalActualSec)})</span>}
        </span>
      </div>
      <p className="rs-owner">
        {s.ownerUid ? name(s.ownerUid) : 'No owner'}
        {s.status !== 'ready' && ' · Not ready'}
      </p>
      <dl className="rs-facts">
        {details(s, name).map(([k, v]) => (
          <div key={k}>
            <dt>{k}</dt>
            <dd>{v}</dd>
          </div>
        ))}
      </dl>
    </li>
  )
}

// One printable page for rehearsal and event day. Lock it once it's final.
export function RunSheet({
  event,
  segments,
  milestones,
  blocks,
  name,
}: {
  event: PlanEvent & { id: string }
  segments: Seg[] // show order
  milestones: (Milestone & { id: string })[]
  blocks: LogisticsBlock[]
  name: (uid?: string | null) => string
}) {
  const mode = useMode()
  const [confirm, setConfirm] = useState<'lock' | 'unlock' | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string>()
  const locked = event.status === 'Locked'
  const canLock = mode.can('editPlan') && event.status === 'Ready' && !!event.signedOffBy
  const canUnlock = locked && mode.can('signOff')

  async function setStatus(status: 'Locked' | 'Ready') {
    setBusy(true)
    setError(undefined)
    try {
      const batch = writeBatch(db)
      batch.update(doc(db, 'events', event.id), { status })
      const m = milestones.find((x) => x.id === 'lock')
      if (status === 'Locked' && m && m.status !== 'done') batch.update(doc(db, 'events', event.id, 'milestones', 'lock'), { status: 'done', doneAt: serverTimestamp() })
      await batch.commit()
      setConfirm(null)
    } catch {
      setError('That didn’t save. Try again.')
    } finally {
      setBusy(false)
    }
  }

  if (segments.length === 0) {
    return (
      <div className="empty compact">
        <p className="empty-text">The run sheet is the one page everyone holds on event day. It fills in as you add segments on the Plan tab.</p>
      </div>
    )
  }

  const rows: RunRow[] = event.type === 'pepRally' ? pepRallyRows(segments, blocks) : []
  return (
    <div className="stack">
      <div className="rs-actions no-print">
        <p className="hint">
          {locked
            ? 'Locked. Nothing in the plan can change until a sponsor unlocks it.'
            : event.status === 'Ready' && event.signedOffBy
              ? 'Signed off. Lock it once the final copy is printed.'
              : 'Lock the run sheet after the event is Ready and a sponsor signs off on the Plan tab.'}
        </p>
        {error && <p className="error" role="alert">{error}</p>}
        <div className="edit-actions">
          <button className="button" onClick={() => window.print()}>
            Print
          </button>
          {canLock && (
            <button className="button secondary" onClick={() => setConfirm('lock')}>
              Lock run sheet
            </button>
          )}
          {canUnlock && (
            <button className="button secondary" onClick={() => setConfirm('unlock')}>
              Unlock
            </button>
          )}
        </div>
      </div>

      <article className="runsheet" aria-label="Run sheet">
        <header className="rs-top">
          <h2 className="rs-name">{event.title}</h2>
          <p className="rs-when">
            {formatEventDate(event.date, true)}
            {event.startTime ? ` · ${formatTime(event.startTime)}` : ''}
            {event.theme ? ` · Theme: ${event.theme}` : ''}
          </p>
          {event.goals.length > 0 && <p className="rs-goals">Goals: {event.goals.join(' · ')}</p>}
          <p className="rs-status">
            {locked ? 'Locked' : event.status}
            {event.signedOffBy ? ` · Signed off by ${name(event.signedOffBy)}` : ''}
          </p>
        </header>

        {event.type === 'pepRally' ? (
          <ol className="rs-list">
            {rows.map((r) =>
              r.kind === 'block' ? (
                <li key={r.name} className="rs-row rs-block">
                  <div className="rs-head">
                    <span className="rs-time">{clockAt(event.startTime, r.startMin)}</span>
                    <span className="rs-title">{r.name}</span>
                    <span className="rs-min">{r.min} min</span>
                  </div>
                </li>
              ) : (
                <SegRow key={r.seg.id} s={r.seg} number={r.number} time={clockAt(event.startTime, r.startMin)} name={name} />
              ),
            )}
          </ol>
        ) : (
          PHASES.map((ph) => {
            const list = segments.filter((s) => s.phase === ph)
            if (list.length === 0) return null
            const used = list.reduce((n, s) => n + (s.minutes ?? 0), 0)
            return (
              <section key={ph} className="rs-phase">
                <h3 className="rs-phase-title">
                  {ph} · {used} of {event.phaseBoxes?.[ph] ?? 0} min
                </h3>
                <ol className="rs-list">
                  {list.map((s) => (
                    <SegRow key={s.id} s={s} number={segments.indexOf(s) + 1} name={name} />
                  ))}
                </ol>
              </section>
            )
          })
        )}
      </article>

      <ConfirmSheet
        open={confirm !== null}
        title={confirm === 'lock' ? 'Lock the run sheet?' : 'Unlock the run sheet?'}
        confirmLabel={confirm === 'lock' ? 'Lock run sheet' : 'Unlock'}
        busy={busy}
        error={error}
        onCancel={() => setConfirm(null)}
        onConfirm={() => setStatus(confirm === 'lock' ? 'Locked' : 'Ready')}
      >
        <p>
          {confirm === 'lock'
            ? 'Nobody can change segments or event details after this. Only a sponsor can unlock it.'
            : 'Officers can edit the plan again. The event stays Ready and signed off until something changes.'}
        </p>
      </ConfirmSheet>
    </div>
  )
}

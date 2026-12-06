import { useEffect, useRef, useState } from 'react'
import { Timestamp, collection, doc, orderBy, query, serverTimestamp, writeBatch } from 'firebase/firestore'
import { db } from '../firebase'
import { ConfirmSheet } from '../components/ConfirmSheet'
import type { Milestone } from '../events/data'
import { useLiveQuery } from '../lib/useFirestore'
import { useMode } from '../shell/ModeContext'
import type { PlanEvent, Segment } from '../../shared/types'
import { clock, diffText, segmentTimes, totals, type RunSegment, type SegmentTime } from './timing'

type Seg = Segment & { id: string }
type Run = { startedAt: Timestamp; endedAt: Timestamp; segmentTimes: SegmentTime[]; totalSec: number }
type Live = { startedAt: number; taps: number[] }

// A phone run sheet for rehearsal: a big timer, one tap per segment, then planned vs actual.
export function RehearsalTimer({
  event,
  segments,
  milestones,
  name,
  showMin,
  uid,
}: {
  event: PlanEvent & { id: string }
  segments: Seg[] // show order
  milestones: (Milestone & { id: string })[]
  name: (uid?: string | null) => string
  showMin: number
  uid: string
}) {
  const mode = useMode()
  const canRun = mode.can('editPlan') && event.status !== 'Locked'
  const key = `rehearsal-${event.id}`
  const [live, setLive] = useState<Live | null>(() => {
    try {
      return JSON.parse(localStorage.getItem(key) ?? 'null')
    } catch {
      return null
    }
  })
  const [now, setNow] = useState(Date.now())
  const [confirmStop, setConfirmStop] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string>()
  const [saved, setSaved] = useState(false)
  const runs = useLiveQuery<Run>(query(collection(db, 'events', event.id, 'rehearsals'), orderBy('startedAt', 'desc')), [event.id])
  const segs: RunSegment[] = segments.map((s) => ({ id: s.id, title: s.title || 'Untitled segment', minutes: s.minutes ?? 0 }))
  const finished = !!live && live.taps.length >= segs.length
  const running = !!live && !finished
  const nextRef = useRef<HTMLButtonElement>(null)

  // Keep the run across a reload, tick the clock, and keep the screen awake while timing.
  useEffect(() => {
    if (live) localStorage.setItem(key, JSON.stringify(live))
    else localStorage.removeItem(key)
  }, [live, key])
  useEffect(() => {
    if (!running) return
    const t = setInterval(() => setNow(Date.now()), 250)
    let lock: { release: () => Promise<void> } | undefined
    const nav = navigator as Navigator & { wakeLock?: { request: (t: 'screen') => Promise<{ release: () => Promise<void> }> } }
    nav.wakeLock?.request('screen').then((l) => (lock = l)).catch(() => {})
    return () => {
      clearInterval(t)
      lock?.release().catch(() => {})
    }
  }, [running])
  useEffect(() => {
    if (running) nextRef.current?.focus()
  }, [running, live?.taps.length])

  function start() {
    setSaved(false)
    setError(undefined)
    setNow(Date.now())
    setLive({ startedAt: Date.now(), taps: [] })
  }

  async function save() {
    if (!live) return
    setBusy(true)
    setError(undefined)
    const times = segmentTimes(segs, live.startedAt, live.taps)
    try {
      const batch = writeBatch(db)
      batch.set(doc(collection(db, 'events', event.id, 'rehearsals')), {
        startedAt: Timestamp.fromMillis(live.startedAt),
        endedAt: Timestamp.fromMillis(live.taps[live.taps.length - 1]),
        segmentTimes: times,
        totalSec: totals(times).actual,
        createdBy: uid,
      })
      for (const t of times) batch.update(doc(db, 'events', event.id, 'segments', t.segId), { rehearsalActualSec: t.actualSec })
      const m = milestones.find((x) => x.id === 'rehearsal')
      if (m && m.status !== 'done') batch.update(doc(db, 'events', event.id, 'milestones', 'rehearsal'), { status: 'done', doneAt: serverTimestamp() })
      await batch.commit()
      setLive(null)
      setSaved(true)
    } catch {
      setError('The run didn’t save. It’s still here, so try again.')
    } finally {
      setBusy(false)
    }
  }

  if (segs.length === 0) {
    return (
      <div className="empty compact">
        <p className="empty-text">Rehearsal times each segment against its planned minutes. Add segments on the Plan tab first.</p>
      </div>
    )
  }

  // ---------- Running ----------
  if (running && live) {
    const i = live.taps.length
    const seg = segments[i]
    const segStart = i === 0 ? live.startedAt : live.taps[i - 1]
    const elapsed = Math.floor((now - segStart) / 1000)
    const planned = segs[i].minutes * 60
    const total = Math.floor((now - live.startedAt) / 1000)
    const over = planned > 0 && elapsed > planned
    const isLast = i === segs.length - 1
    return (
      <section className="rehearsal-live" aria-label="Rehearsal timer">
        <p className="rehearsal-step">
          Segment {i + 1} of {segs.length}
        </p>
        <h2 className="rehearsal-title">{segs[i].title}</h2>
        {seg.ownerUid && <p className="hint">{name(seg.ownerUid)}</p>}
        <p className={`rehearsal-clock${over ? ' over' : ''}`} role="timer" aria-live="off">
          {clock(elapsed)}
        </p>
        <p className="rehearsal-planned">
          {planned > 0 ? `Planned ${clock(planned)}` : 'No planned minutes'}
          {over && ` · ${clock(elapsed - planned)} over`}
        </p>
        {seg.transitionOut && (
          <p className="rehearsal-cue">
            <span>Transition out</span>
            {seg.transitionOut}
          </p>
        )}
        <button ref={nextRef} className="button rehearsal-next" onClick={() => setLive({ ...live, taps: [...live.taps, Date.now()] })}>
          {isLast ? 'Finish' : `Next: ${segs[i + 1].title}`}
        </button>
        <p className="rehearsal-total">
          Show time {clock(total)} of {showMin}:00
        </p>
        <button className="text-button danger" onClick={() => setConfirmStop(true)}>
          Stop and discard
        </button>
        <ConfirmSheet
          open={confirmStop}
          title="Stop this rehearsal?"
          confirmLabel="Discard run"
          onCancel={() => setConfirmStop(false)}
          onConfirm={() => {
            setConfirmStop(false)
            setLive(null)
          }}
        >
          <p>The times so far won’t be saved.</p>
        </ConfirmSheet>
      </section>
    )
  }

  // ---------- Finished, not saved ----------
  if (finished && live) {
    const times = segmentTimes(segs, live.startedAt, live.taps)
    return (
      <section className="stack" aria-labelledby="run-done">
        <h2 id="run-done" className="section-title">
          Run finished
        </h2>
        <Results times={times} segs={segs} showMin={showMin} />
        {error && <p className="error" role="alert">{error}</p>}
        <div className="edit-actions">
          <button className="button" onClick={save} disabled={busy} aria-busy={busy}>
            {busy ? 'Saving…' : 'Save run'}
          </button>
          <button className="button secondary" onClick={() => setConfirmStop(true)} disabled={busy}>
            Discard
          </button>
        </div>
        <ConfirmSheet open={confirmStop} title="Discard this run?" confirmLabel="Discard run" onCancel={() => setConfirmStop(false)} onConfirm={() => { setConfirmStop(false); setLive(null) }}>
          <p>The times won’t be saved.</p>
        </ConfirmSheet>
      </section>
    )
  }

  // ---------- Before a run ----------
  const plannedTotal = segs.reduce((s, x) => s + x.minutes * 60, 0)
  const past = runs.status === 'ready' ? runs.data : []
  return (
    <div className="stack">
      <section className="card" aria-labelledby="rehearsal-heading">
        <h2 id="rehearsal-heading" className="card-title">
          Rehearsal
        </h2>
        <p className="hint">
          Run the whole show once with a phone in hand. Tap Next at each segment change, and the app logs how long each one really took. {segs.length} segments, {clock(plannedTotal)} planned.
        </p>
        {saved && <p className="notice" role="status">Run saved. The Rehearsal milestone is marked done.</p>}
        {canRun && (
          <button className="button" onClick={start}>
            {past.length ? 'Start another run' : 'Start rehearsal'}
          </button>
        )}
      </section>
      {past.map((r, n) => (
        <section key={r.id} className="card" aria-label={`Run ${past.length - n}`}>
          <h3 className="card-title">
            {n === 0 ? 'Latest run' : `Run ${past.length - n}`} ·{' '}
            {r.startedAt.toDate().toLocaleDateString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })}
          </h3>
          <Results times={r.segmentTimes} segs={segs} showMin={showMin} />
        </section>
      ))}
    </div>
  )
}

function Results({ times, segs, showMin }: { times: SegmentTime[]; segs: RunSegment[]; showMin: number }) {
  const title = new Map(segs.map((s) => [s.id, s.title]))
  const t = totals(times)
  return (
    <>
      <ol className="run-results">
        {times.map((x, i) => {
          const d = x.plannedSec ? x.actualSec - x.plannedSec : 0
          return (
            <li key={x.segId + i} className="run-row">
              <span className="run-name">{title.get(x.segId) ?? 'Removed segment'}</span>
              <span className="run-times">
                {clock(x.actualSec)} <span className="run-planned">of {clock(x.plannedSec)}</span>
              </span>
              {x.plannedSec > 0 && <span className={`status ${d > 5 ? 'status-warn' : 'status-neutral'}`}>{diffText(d)}</span>}
            </li>
          )
        })}
      </ol>
      <p className={`run-total${t.actual > showMin * 60 ? ' over' : ''}`}>
        Total {clock(t.actual)} of {clock(t.planned)} planned. {t.actual > showMin * 60 ? `Over the ${showMin}-minute show by ${clock(t.actual - showMin * 60)}.` : `Fits the ${showMin}-minute show.`}
      </p>
    </>
  )
}

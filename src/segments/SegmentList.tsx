import { useState } from 'react'
import { addDoc, collection, serverTimestamp, writeBatch, doc } from 'firebase/firestore'
import { db } from '../firebase'
import type { Person } from '../events/data'
import { useMode } from '../shell/ModeContext'
import { homeGamePhases, inShowOrder, pepRallyClock } from '../../shared/clock'
import { PHASES, type Phase, type PlanEvent, type Segment, type SegmentType } from '../../shared/types'
import { SegmentCard } from './SegmentCard'
import { TYPE_LABELS, newSegment } from './segmentWrites'
import { TypeIcon } from './TypeIcon'

type Seg = Segment & { id: string }

export function SegmentList({
  event,
  segments,
  people,
  name,
  infoCapMin,
  showMin,
  uid,
  onDuplicate,
  pickGame,
  onAskCoach,
  onAskCoachAll,
}: {
  event: PlanEvent & { id: string }
  segments: Seg[]
  people: Person[]
  name: (uid?: string) => string
  infoCapMin: number
  showMin: number
  uid: string
  onDuplicate?: (seg: Seg) => Promise<string | void>
  pickGame?: (apply: (patch: Partial<Segment>) => void, minutes?: number) => void
  onAskCoach?: (seg: Seg) => void
  onAskCoachAll?: () => void
}) {
  const mode = useMode()
  const canEdit = mode.can('editPlan') && event.status !== 'Locked'
  const isHome = event.type === 'homeGame'
  // Which add slot shows its type choices: 'all' for a rally, or a phase. An empty plan opens on it.
  const [slot, setSlot] = useState<string | null>(segments.length === 0 ? (isHome ? 'Pregame' : 'all') : null)
  const [busy, setBusy] = useState(false)
  // Which card to open in edit mode: a new or copied segment, or the next one after Save and next.
  // The count makes asking for the same card twice still open it.
  const [request, setRequest] = useState<{ id: string; n: number } | null>(null)
  const openForEdit = (id: string) => setRequest((r) => ({ id, n: (r?.n ?? 0) + 1 }))
  const [error, setError] = useState<string>()

  const ordered = inShowOrder(segments) as Seg[]
  const groups: { phase?: Phase; items: Seg[] }[] = isHome
    ? PHASES.map((phase) => ({ phase, items: ordered.filter((s) => s.phase === phase) }))
    : [{ items: ordered }]

  async function add(type: SegmentType, phase?: Phase) {
    setBusy(true)
    setError(undefined)
    try {
      const order = Math.max(0, ...segments.map((s) => s.order)) + 1
      const ref = await addDoc(collection(db, 'events', event.id, 'segments'), {
        ...newSegment(type, order, phase),
        createdBy: uid,
        createdAt: serverTimestamp(),
      })
      openForEdit(ref.id)
      setSlot(null)
    } catch {
      setError('The segment didn’t save. Try again.')
    } finally {
      setBusy(false)
    }
  }

  // Swap places with the neighbour in the same group. Order-only writes skip the gate.
  async function move(list: Seg[], index: number, dir: -1 | 1) {
    const a = list[index]
    const b = list[index + dir]
    if (!a || !b) return
    const batch = writeBatch(db)
    batch.update(doc(db, 'events', event.id, 'segments', a.id), { order: b.order })
    batch.update(doc(db, 'events', event.id, 'segments', b.id), { order: a.order === b.order ? a.order + dir : a.order })
    await batch.commit()
  }

  const rally = pepRallyClock(segments, showMin)
  const phaseUse = homeGamePhases(segments, event.phaseBoxes ?? {})
  const roomText = (left: number) => (left > 0 ? `${left} min left` : left === 0 ? 'Clock is full' : `${-left} min over`)

  let n = 0
  const slotFor = (key: string, phase?: Phase) => {
    const left = phase ? (() => { const u = phaseUse.find((x) => x.phase === phase)!; return u.box - u.used })() : rally.left
    return (
      <AddSlot
        number={n + 1}
        label={phase ? `Add to ${phase.toLowerCase()}` : 'Add a segment'}
        room={roomText(left)}
        tight={left <= 0}
        open={slot === key}
        busy={busy}
        error={slot === key ? error : undefined}
        intro={
          segments.length === 0 && slot === key
            ? isHome
              ? 'Segments are the pieces of the night: games, hype moments, shout-outs and announcements. Pick a type to plan the first one.'
              : `Segments are the pieces of the show: games, hype moments, shout-outs and announcements. Pick a type to start filling the ${showMin} minutes.`
            : undefined
        }
        onOpen={() => { setError(undefined); setSlot(key) }}
        onClose={() => setSlot(null)}
        onPick={(t) => add(t, phase)}
      />
    )
  }

  return (
    <section className="segments" aria-labelledby="segments-heading">
      <div className="section-head">
        <h2 id="segments-heading" className="section-title">
          Run of show
        </h2>
        {onAskCoachAll && (
          <button className="text-button" onClick={onAskCoachAll}>
            Ask Kevin <span className="ai-tag">AI</span>
          </button>
        )}
      </div>

      {segments.length === 0 && !canEdit && (
        <div className="empty compact">
          <p className="empty-text">No segments planned yet. Officers add them here, and they show up as the run of show.</p>
        </div>
      )}

      {groups.map((g) =>
        isHome && g.items.length === 0 ? (
          (canEdit || segments.length > 0) && (
            <div key={g.phase} className="phase-group">
              <h3 className="phase-title">{g.phase}</h3>
              {canEdit ? slotFor(g.phase!, g.phase) : <p className="hint">Nothing planned for {g.phase?.toLowerCase()} yet.</p>}
            </div>
          )
        ) : (
          <div key={g.phase ?? 'all'} className="phase-group">
            {isHome && <h3 className="phase-title">{g.phase}</h3>}
            <ol className="seg-list">
              {g.items.map((s, i) => {
                n += 1
                const after = ordered[ordered.indexOf(s) + 1]
                return (
                  <SegmentCard
                    key={s.id}
                    seg={s}
                    number={n}
                    eventId={event.id}
                    people={people}
                    name={name}
                    infoCapMin={infoCapMin}
                    isHomeGame={isHome}
                    canEdit={canEdit}
                    canOverride={mode.can('overrideGate')}
                    uid={uid}
                    isFirst={i === 0}
                    isLast={i === g.items.length - 1}
                    onMove={(dir) => move(g.items, i, dir)}
                    onDuplicate={onDuplicate ? async () => { const id = await onDuplicate(s); if (id) openForEdit(id) } : undefined}
                    onNext={after ? () => openForEdit(after.id) : undefined}
                    pickGame={pickGame}
                    onAskCoach={onAskCoach ? () => onAskCoach(s) : undefined}
                    editRequest={request?.id === s.id ? request.n : undefined}
                  />
                )
              })}
            </ol>
            {canEdit && (isHome ? slotFor(g.phase!, g.phase) : slotFor('all'))}
          </div>
        ),
      )}

    </section>
  )
}

const TYPE_LINES: Record<SegmentType, string> = {
  game: 'Students play on the floor',
  hype: 'Performers take the floor',
  recognition: 'Shout-outs for people',
  info: 'One speaker, one message',
}

// The next spot in the run of show. Tapping it shows the four types, and picking one adds the
// segment and opens it for editing, so a new segment is one tap from the plan.
function AddSlot(p: {
  number: number
  label: string
  room: string
  tight: boolean
  open: boolean
  busy: boolean
  error?: string
  intro?: string
  onOpen: () => void
  onClose: () => void
  onPick: (t: SegmentType) => void
}) {
  if (!p.open) {
    return (
      <button className="add-slot" onClick={p.onOpen}>
        <span className="seg-num ghost" aria-hidden="true"><span>{p.number}</span></span>
        <span className="add-slot-label">{p.label}</span>
        <span className={`add-slot-room${p.tight ? ' tight' : ''}`}>{p.room}</span>
      </button>
    )
  }
  return (
    <div className="add-slot open" role="group" aria-label={p.label}>
      <div className="add-slot-head">
        <span className="seg-num ghost" aria-hidden="true"><span>{p.number}</span></span>
        <span className="add-slot-label">{p.number === 1 ? 'What opens the show?' : 'What comes next?'}</span>
        <span className={`add-slot-room${p.tight ? ' tight' : ''}`}>{p.room}</span>
      </div>
      {p.intro && <p className="add-slot-intro">{p.intro}</p>}
      <div className="type-grid">
        {(Object.keys(TYPE_LABELS) as SegmentType[]).map((t) => (
          <button key={t} className={`type-tile t-${t}`} onClick={() => p.onPick(t)} disabled={p.busy}>
            <span className="type-tile-icon"><TypeIcon type={t} size={20} /></span>
            <strong>{TYPE_LABELS[t]}</strong>
            <span>{TYPE_LINES[t]}</span>
          </button>
        ))}
      </div>
      {p.error && <p className="error" role="alert">{p.error}</p>}
      {!p.intro && (
        <button className="text-button add-slot-cancel" onClick={p.onClose} disabled={p.busy}>
          Not now
        </button>
      )}
    </div>
  )
}

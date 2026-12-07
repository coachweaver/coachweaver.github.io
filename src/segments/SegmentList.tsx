import { useState } from 'react'
import { addDoc, collection, serverTimestamp, writeBatch, doc } from 'firebase/firestore'
import { db } from '../firebase'
import { Sheet } from '../components/Sheet'
import type { Person } from '../events/data'
import { useMode } from '../shell/ModeContext'
import { inShowOrder } from '../../shared/clock'
import { PHASES, type Phase, type PlanEvent, type Segment, type SegmentType } from '../../shared/types'
import { SegmentCard } from './SegmentCard'
import { TYPE_LABELS, newSegment } from './segmentWrites'

type Seg = Segment & { id: string }

export function SegmentList({
  event,
  segments,
  people,
  name,
  infoCapMin,
  uid,
  onDuplicate,
  pickGame,
  onAskCoach,
}: {
  event: PlanEvent & { id: string }
  segments: Seg[]
  people: Person[]
  name: (uid?: string) => string
  infoCapMin: number
  uid: string
  onDuplicate?: (seg: Seg) => Promise<string | void>
  pickGame?: (apply: (patch: Partial<Segment>) => void, minutes?: number) => void
  onAskCoach?: (seg: Seg) => void
}) {
  const mode = useMode()
  const canEdit = mode.can('editPlan') && event.status !== 'Locked'
  const isHome = event.type === 'homeGame'
  const [adding, setAdding] = useState(false)
  const [newType, setNewType] = useState<SegmentType>('game')
  const [newPhase, setNewPhase] = useState<Phase>('Pregame')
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

  async function add() {
    setBusy(true)
    setError(undefined)
    try {
      const order = Math.max(0, ...segments.map((s) => s.order)) + 1
      const ref = await addDoc(collection(db, 'events', event.id, 'segments'), {
        ...newSegment(newType, order, isHome ? newPhase : undefined),
        createdBy: uid,
        createdAt: serverTimestamp(),
      })
      openForEdit(ref.id)
      setAdding(false)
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

  let n = 0
  return (
    <section className="segments" aria-labelledby="segments-heading">
      <div className="section-head">
        <h2 id="segments-heading" className="section-title">
          Segments
        </h2>
        {canEdit && (
          <button className="text-button" onClick={() => setAdding(true)}>
            Add a segment
          </button>
        )}
      </div>

      {segments.length === 0 && (
        <div className="empty compact">
          <p className="empty-text">
            {canEdit
              ? 'Segments are the pieces of the show: games, hype moments, shout-outs and announcements. Add the first one to start filling the clock.'
              : 'No segments planned yet.'}
          </p>
          {canEdit && (
            <button className="button" onClick={() => setAdding(true)}>
              Add the first segment
            </button>
          )}
        </div>
      )}

      {groups.map((g) =>
        isHome && g.items.length === 0 ? (
          segments.length > 0 && (
            <div key={g.phase} className="phase-group">
              <h3 className="phase-title">{g.phase}</h3>
              <p className="hint">Nothing planned for {g.phase?.toLowerCase()} yet.</p>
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
          </div>
        ),
      )}

      <Sheet
        open={adding}
        title="Add a segment"
        onClose={() => setAdding(false)}
        busy={busy}
        footer={
          <>
            {error && <p className="error" role="alert">{error}</p>}
            <button className="button" onClick={add} disabled={busy} aria-busy={busy}>
              {busy ? 'Adding…' : `Add ${TYPE_LABELS[newType].toLowerCase()}`}
            </button>
          </>
        }
      >
        <fieldset className="choices">
          <legend>Type</legend>
          <div className="type-options">
            {(Object.keys(TYPE_LABELS) as SegmentType[]).map((t) => (
              <label key={t} className="type-option">
                <input type="radio" name="new-type" checked={newType === t} onChange={() => setNewType(t)} />
                <span>
                  <strong>{TYPE_LABELS[t]}</strong>
                  <span>
                    {t === 'game' && 'Students play on the floor. Needs steps, a win condition and supplies.'}
                    {t === 'hype' && 'A performance or hype moment. Needs performers and a start cue.'}
                    {t === 'recognition' && 'Shout-outs for people. Needs a name list link and a presenter.'}
                    {t === 'info' && 'An announcement. One speaker, one sentence, short.'}
                  </span>
                </span>
              </label>
            ))}
          </div>
        </fieldset>
        {isHome && (
          <fieldset className="choices">
            <legend>Part of the game</legend>
            <div className="chips">
              {PHASES.map((ph) => (
                <label key={ph} className="chip">
                  <input type="radio" name="new-phase" checked={newPhase === ph} onChange={() => setNewPhase(ph)} />
                  <span>{ph}</span>
                </label>
              ))}
            </div>
          </fieldset>
        )}
      </Sheet>
    </section>
  )
}

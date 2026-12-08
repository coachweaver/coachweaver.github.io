import { useCallback, useEffect, useState } from 'react'
import { deleteDoc, doc, serverTimestamp, updateDoc } from 'firebase/firestore'
import { db } from '../firebase'
import { ConfirmSheet } from '../components/ConfirmSheet'
import type { Person } from '../events/data'
import { StatusChip } from '../events/StatusChip'
import { FIELD_LABELS, missingFields, requiredCount } from '../../shared/readiness'
import type { Segment } from '../../shared/types'
import { ReadySheet } from './ReadySheet'
import { SegmentForm } from './SegmentForm'
import { SegmentView } from './SegmentView'
import { TYPE_LABELS, prepareSave } from './segmentWrites'
import { TypeTag } from './TypeIcon'

type Props = {
  seg: Segment & { id: string }
  number: number
  eventId: string
  people: Person[]
  name: (uid?: string) => string
  infoCapMin: number
  isHomeGame: boolean
  canEdit: boolean
  canOverride: boolean
  uid: string
  isFirst: boolean
  isLast: boolean
  onMove: (dir: -1 | 1) => void
  onDuplicate?: () => void
  pickGame?: (apply: (patch: Partial<Segment>) => void, minutes?: number) => void
  editRequest?: number // changes each time this card is asked to open in edit mode
  onNext?: () => void // opens the next segment in edit mode
  onAskCoach?: () => void
}

// One edit surface: a card with a view mode and an edit mode. In view mode there are
// no inputs at all, and people who can't edit never see an Edit button.
export function SegmentCard(p: Props) {
  const { seg } = p
  const [open, setOpen] = useState(false)
  const [draft, setDraft] = useState<Segment | null>(null)
  const [focusField, setFocusField] = useState<string>()
  const [readyOpen, setReadyOpen] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string>()
  const [notice, setNotice] = useState<string>()
  const ref = doc(db, 'events', p.eventId, 'segments', seg.id)
  const fid = useCallback((field: string) => `seg-${seg.id}-${field}`, [seg.id])

  // A new or copied segment, or the next one after Save and next, opens straight into edit
  // mode. The card can appear before the add finishes (Firestore shows local writes at once),
  // so this runs on change.
  useEffect(() => {
    if (p.editRequest !== undefined && p.canEdit) {
      setNotice(undefined)
      setOpen(true)
      setDraft(structuredClone(seg))
      requestAnimationFrame(() => document.getElementById(`card-${seg.id}`)?.scrollIntoView({ block: 'start', behavior: 'smooth' }))
    }
  }, [p.editRequest])

  const missing = missingFields(seg, p.infoCapMin)
  const count = requiredCount(seg, p.infoCapMin)
  const editing = draft !== null && p.canEdit

  async function write(update: Record<string, unknown>) {
    setBusy(true)
    setError(undefined)
    try {
      await updateDoc(ref, update)
      return true
    } catch {
      setError('That didn’t save. Check your connection and try again.')
      return false
    } finally {
      setBusy(false)
    }
  }

  async function save(thenNext = false) {
    if (!draft) return
    const { update, droppedToNotReady, newGame } = prepareSave(seg, draft, p.infoCapMin)
    if (await write(update)) {
      if (thenNext && p.onNext) {
        setDraft(null)
        setFocusField(undefined)
        setNotice(undefined)
        setOpen(false)
        p.onNext()
        return
      }
      setDraft(null)
      setFocusField(undefined)
      setNotice(
        newGame
          ? 'Moved back to Not ready. Check the new game’s steps and supplies before marking it ready.'
          : droppedToNotReady.length
          ? `Moved back to Not ready. ${droppedToNotReady.map((f) => FIELD_LABELS[f] ?? f).join(', ')} still ${droppedToNotReady.length === 1 ? 'needs' : 'need'} filling in.`
          : undefined,
      )
    }
  }

  function markReady() {
    setNotice(undefined)
    if (missing.length === 0) write({ status: 'ready', readyBy: p.uid, readyAt: serverTimestamp() })
    else setReadyOpen(true)
  }

  const meta = [
    seg.minutes ? `${seg.minutes} min` : null,
    seg.energy ? `Energy ${seg.energy}` : null,
    seg.ownerUid ? p.name(seg.ownerUid) : 'No owner',
  ].filter(Boolean)

  return (
    <li className={`seg-card seg-${seg.status} t-${seg.type}${open ? ' open' : ''}`} id={`card-${seg.id}`}>
      <button className="seg-head" aria-expanded={open} onClick={() => setOpen(!open)}>
        <span className="seg-num" aria-hidden="true">
          <span>{p.number}</span>
        </span>
        <span className="seg-main">
          <span className="seg-title">{seg.title || `Untitled ${TYPE_LABELS[seg.type].toLowerCase()}`}</span>
          <span className="seg-meta">
            <TypeTag type={seg.type} short />
            <span>{meta.join(' · ')}</span>
          </span>
        </span>
        <span className="seg-side">
          <StatusChip status={seg.status} />
          {seg.status !== 'ready' && (
            <span className="seg-count">
              {count.filled} of {count.total} required
            </span>
          )}
        </span>
      </button>

      {open && (
        <div className="seg-body">
          {notice && <p className="notice" role="status">{notice}</p>}
          {editing ? (
            <>
              <SegmentForm
                fid={fid}
                draft={draft!}
                set={(patch) => setDraft({ ...draft!, ...patch })}
                people={p.people}
                infoCapMin={p.infoCapMin}
                isHomeGame={p.isHomeGame}
                focusField={focusField}
                pickGame={p.pickGame ? () => p.pickGame!((patch) => setDraft((d) => ({ ...d!, ...patch })), draft!.minutes) : undefined}
              />
              {error && <p className="error" role="alert">{error}</p>}
              <div className="edit-actions">
                <button className="button" onClick={() => save()} disabled={busy} aria-busy={busy}>
                  {busy ? 'Saving…' : 'Save'}
                </button>
                {p.onNext && (
                  <button className="button secondary" onClick={() => save(true)} disabled={busy}>
                    Save and next
                  </button>
                )}
                <button className="button secondary" onClick={() => { setDraft(null); setFocusField(undefined) }} disabled={busy}>
                  Cancel
                </button>
              </div>
            </>
          ) : (
            <>
              <SegmentView seg={seg} name={p.name} />
              {error && <p className="error" role="alert">{error}</p>}
              {p.canEdit && (
                <div className="seg-actions">
                  {seg.status === 'notReady' ? (
                    <button className="button" onClick={markReady} disabled={busy}>
                      Mark ready
                    </button>
                  ) : (
                    <button className="button secondary" onClick={() => write({ status: 'notReady', overrideReason: '' })} disabled={busy}>
                      Mark not ready
                    </button>
                  )}
                  <button className="button secondary" onClick={() => { setNotice(undefined); setDraft(structuredClone(seg)) }}>
                    Edit
                  </button>
                  <div className="seg-tools">
                    <button className="text-button" onClick={() => p.onMove(-1)} disabled={p.isFirst} aria-label={`Move ${seg.title || 'segment'} earlier`}>
                      Move up
                    </button>
                    <button className="text-button" onClick={() => p.onMove(1)} disabled={p.isLast} aria-label={`Move ${seg.title || 'segment'} later`}>
                      Move down
                    </button>
                    {p.onAskCoach && (
                      <button className="text-button" onClick={p.onAskCoach}>
                        Ask Kevin
                      </button>
                    )}
                    {p.onDuplicate && (
                      <button className="text-button" onClick={p.onDuplicate}>
                        Copy
                      </button>
                    )}
                    <button className="text-button danger" onClick={() => setConfirmDelete(true)}>
                      Delete
                    </button>
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      )}

      {p.canEdit && (
        <>
      <ReadySheet
        open={readyOpen}
        seg={seg}
        missing={missing}
        infoCapMin={p.infoCapMin}
        canOverride={p.canOverride}
        onClose={() => setReadyOpen(false)}
        onFix={(field) => {
          setOpen(true)
          setDraft(structuredClone(seg))
          setFocusField(field)
        }}
        onOverride={async (reason) => {
          await updateDoc(ref, { status: 'ready', overrideReason: reason, readyBy: p.uid, readyAt: serverTimestamp() })
        }}
      />
      <ConfirmSheet
        open={confirmDelete}
        title={`Delete ${seg.title || 'this segment'}?`}
        confirmLabel="Delete segment"
        busy={busy}
        onCancel={() => setConfirmDelete(false)}
        onConfirm={async () => {
          setBusy(true)
          await deleteDoc(ref)
          setBusy(false)
          setConfirmDelete(false)
        }}
      >
        <p>This removes the segment from the plan. It can’t be undone.</p>
      </ConfirmSheet>
        </>
      )}
    </li>
  )
}

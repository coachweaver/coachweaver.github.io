import { useEffect, useState } from 'react'
import { addDoc, collection, deleteDoc, doc, serverTimestamp, updateDoc } from 'firebase/firestore'
import { db } from '../firebase'
import { Sheet } from '../components/Sheet'
import type { Coordination } from '../events/data'
import { shortDate } from '../lib/dates'
import { useMode } from '../shell/ModeContext'
import { todayInSchool } from '../../shared/milestones'
import type { PlanEvent } from '../../shared/types'
import { ASK_STATUS, PARTNER_TYPES, askState } from './taskLogic'

type Item = Coordination & { id: string }
type Draft = { partner: string; partnerType: Coordination['partnerType'] | ''; need: string; askBy: string }
const EMPTY: Draft = { partner: '', partnerType: '', need: '', askBy: '' }
const ORDER: Record<Coordination['status'], number> = { notAsked: 0, asked: 1, confirmed: 2 }

// Everyone outside the club the event depends on: other clubs, teachers, coaches, admin, custodial, AV.
export function PartnerList({ event, items }: { event: PlanEvent & { id: string }; items: Item[] }) {
  const mode = useMode()
  const isEditor = mode.can('editPlan')
  const today = todayInSchool()
  const [editing, setEditing] = useState<Item | 'new' | null>(null)
  const [error, setError] = useState<string>()
  const sorted = [...items].sort((a, b) => ORDER[a.status] - ORDER[b.status] || (a.askBy ?? '9999').localeCompare(b.askBy ?? '9999'))
  const confirmed = items.filter((i) => i.status === 'confirmed').length

  async function setStatus(item: Item, status: Coordination['status']) {
    setError(undefined)
    try {
      await updateDoc(doc(db, 'events', event.id, 'coordination', item.id), { status })
    } catch {
      setError('That didn’t save. Try again.')
    }
  }

  return (
    <section className="segments" aria-labelledby="partners-heading">
      <div className="section-head">
        <h2 id="partners-heading" className="section-title">
          Partners
        </h2>
        {isEditor && items.length > 0 && (
          <button className="text-button" onClick={() => setEditing('new')}>
            Add a partner
          </button>
        )}
      </div>
      {items.length > 0 && (
        <p className="hint">
          {confirmed} of {items.length} confirmed
        </p>
      )}
      {error && <p className="error" role="alert">{error}</p>}

      {items.length === 0 ? (
        <div className="empty compact">
          <p className="empty-text">
            {isEditor
              ? 'List everyone outside the club this event needs, like the band, a coach, custodial or AV. Ask early and track each one to confirmed.'
              : 'No partners listed for this event yet.'}
          </p>
          {isEditor && (
            <button className="button" onClick={() => setEditing('new')}>
              Add the first partner
            </button>
          )}
        </div>
      ) : (
        <ul className="partner-list">
          {sorted.map((c) => {
            const late = askState(c, today)
            return (
              <li key={c.id} className={`partner-card ${c.status}`}>
                <div className="partner-head">
                  <div className="partner-main">
                    {isEditor ? (
                      <button className="task-title link" onClick={() => setEditing(c)}>
                        {c.partner}
                      </button>
                    ) : (
                      <span className="task-title">{c.partner}</span>
                    )}
                    <span className="task-meta">
                      {PARTNER_TYPES[c.partnerType]}
                      {c.askBy ? ` · Ask by ${shortDate(c.askBy)}` : ''}
                    </span>
                  </div>
                  {late !== 'ok' && <span className={`status ${late === 'late' ? 'status-bad' : 'status-warn'}`}>{late === 'late' ? 'Ask is late' : 'Ask soon'}</span>}
                </div>
                {c.need && <p className="partner-need">{c.need}</p>}
                {isEditor ? (
                  <fieldset className="choices">
                    <legend className="visually-hidden">Status for {c.partner}</legend>
                    <div className="segmented">
                      {(Object.keys(ASK_STATUS) as Coordination['status'][]).map((s) => (
                        <label key={s} className="chip">
                          <input type="radio" name={`ask-${c.id}`} checked={c.status === s} onChange={() => setStatus(c, s)} />
                          <span>{ASK_STATUS[s]}</span>
                        </label>
                      ))}
                    </div>
                  </fieldset>
                ) : (
                  <span className={`status ${c.status === 'confirmed' ? 'status-good' : 'status-neutral'}`}>{ASK_STATUS[c.status]}</span>
                )}
              </li>
            )
          })}
        </ul>
      )}

      {isEditor && <PartnerSheet open={editing !== null} eventId={event.id} item={editing && editing !== 'new' ? editing : undefined} onClose={() => setEditing(null)} maxDate={event.date} />}
    </section>
  )
}

function PartnerSheet({ open, eventId, item, onClose, maxDate }: { open: boolean; eventId: string; item?: Item; onClose: () => void; maxDate: string }) {
  const [d, setD] = useState<Draft>(EMPTY)
  const [tried, setTried] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string>()

  useEffect(() => {
    if (!open) return
    setTried(false)
    setError(undefined)
    setD(item ? { partner: item.partner, partnerType: item.partnerType, need: item.need ?? '', askBy: item.askBy ?? '' } : EMPTY)
  }, [open, item])

  const problems = [!d.partner.trim() && 'Add who it is.', !d.partnerType && 'Pick what kind of partner.'].filter(Boolean) as string[]

  async function save() {
    setTried(true)
    if (problems.length) return
    setBusy(true)
    setError(undefined)
    const body = { partner: d.partner.trim(), partnerType: d.partnerType, need: d.need.trim(), askBy: d.askBy || null }
    try {
      if (item) await updateDoc(doc(db, 'events', eventId, 'coordination', item.id), body)
      else await addDoc(collection(db, 'events', eventId, 'coordination'), { ...body, status: 'notAsked', createdAt: serverTimestamp() })
      onClose()
    } catch {
      setError('That didn’t save. Try again.')
    } finally {
      setBusy(false)
    }
  }

  async function remove() {
    if (!item) return
    setBusy(true)
    try {
      await deleteDoc(doc(db, 'events', eventId, 'coordination', item.id))
      onClose()
    } catch {
      setError('That wasn’t deleted. Try again.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Sheet
      open={open}
      title={item ? 'Edit partner' : 'Add a partner'}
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
            {busy ? 'Saving…' : item ? 'Save partner' : 'Add partner'}
          </button>
          {item && (
            <button className="text-button danger" onClick={remove} disabled={busy}>
              Delete partner
            </button>
          )}
        </>
      }
    >
      <div className="field">
        <label className="field-label" htmlFor="partner-name">Who</label>
        <input id="partner-name" className="input" value={d.partner} onChange={(e) => setD({ ...d, partner: e.target.value })} placeholder="Marching band, Coach Lee, AV club" autoComplete="off" />
        <p className="hint">Use a group or a staff title. Student names stay out of the plan.</p>
      </div>
      <fieldset className="choices">
        <legend>Kind</legend>
        <div className="chips" style={{ gridTemplateColumns: 'repeat(4, minmax(0, 1fr))' }}>
          {(Object.keys(PARTNER_TYPES) as Coordination['partnerType'][]).map((t) => (
            <label key={t} className="chip">
              <input type="radio" name="partner-type" checked={d.partnerType === t} onChange={() => setD({ ...d, partnerType: t })} />
              <span>{PARTNER_TYPES[t]}</span>
            </label>
          ))}
        </div>
      </fieldset>
      <div className="field">
        <label className="field-label" htmlFor="partner-need">What we need from them</label>
        <input id="partner-need" className="input" value={d.need} onChange={(e) => setD({ ...d, need: e.target.value })} placeholder="Play the fight song after the first game" autoComplete="off" />
      </div>
      <div className="field">
        <label className="field-label" htmlFor="partner-ask">Ask by</label>
        <input id="partner-ask" className="input" type="date" max={maxDate} value={d.askBy} onChange={(e) => setD({ ...d, askBy: e.target.value })} />
      </div>
    </Sheet>
  )
}

import { useState } from 'react'
import { Sheet } from '../components/Sheet'
import type { PlanEvent, Segment } from '../../shared/types'
import { saveTemplate } from './data'

// Editors save a finished plan so the next event starts from it instead of a blank page.
export function ReuseCard({ event, segments, uid }: { event: PlanEvent & { id: string }; segments: Segment[]; uid: string }) {
  const [open, setOpen] = useState(false)
  const [name, setName] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string>()
  const [saved, setSaved] = useState<string>()
  if (segments.length === 0) return null

  async function save() {
    if (!name.trim()) {
      setError('Give the template a name.')
      return
    }
    setBusy(true)
    setError(undefined)
    try {
      await saveTemplate(name, event.type, segments, uid)
      setSaved(name.trim())
      setOpen(false)
    } catch {
      setError('The template didn’t save. Try again.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="card" aria-labelledby="reuse-heading">
      <h2 id="reuse-heading" className="card-title">
        Reuse this plan
      </h2>
      <p className="hint">
        {saved
          ? `Saved as ${saved}. Pick it under Start from when you make the next ${event.type === 'pepRally' ? 'pep rally' : 'home game'}.`
          : `Save the ${segments.length} segments as a template. Dates and people aren’t saved, and every segment starts Not ready.`}
      </p>
      <button
        className="button secondary"
        onClick={() => {
          setName(event.title)
          setError(undefined)
          setOpen(true)
        }}
      >
        Save as a template
      </button>
      <Sheet
        open={open}
        title="Save as a template"
        onClose={() => setOpen(false)}
        busy={busy}
        footer={
          <>
            {error && <p className="error" role="alert">{error}</p>}
            <button className="button" onClick={save} disabled={busy} aria-busy={busy}>
              {busy ? 'Saving…' : 'Save template'}
            </button>
          </>
        }
      >
        <div className="field">
          <label className="field-label" htmlFor="tpl-name">Template name</label>
          <input id="tpl-name" className="input" value={name} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && save()} autoComplete="off" />
          <p className="hint">Name it for the kind of event, like Fall pep rally or Senior night.</p>
        </div>
      </Sheet>
    </section>
  )
}

import { useState } from 'react'
import { Sheet } from '../components/Sheet'
import { FIELD_LABELS, missingReason } from '../../shared/readiness'
import type { Segment } from '../../shared/types'

// Opens when "Mark ready" finds gaps. Each gap has a jump link to its field.
// A sponsor can override with a written reason (never for an info segment over the cap).
export function ReadySheet({
  open,
  seg,
  missing,
  infoCapMin,
  canOverride,
  onFix,
  onOverride,
  onClose,
}: {
  open: boolean
  seg: Segment
  missing: string[]
  infoCapMin: number
  canOverride: boolean
  onFix: (field: string) => void
  onOverride: (reason: string) => Promise<void>
  onClose: () => void
}) {
  const [overriding, setOverriding] = useState(false)
  const [reason, setReason] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string>()
  const infoOver = seg.type === 'info' && typeof seg.minutes === 'number' && seg.minutes > infoCapMin

  function close() {
    setOverriding(false)
    setReason('')
    setError(undefined)
    onClose()
  }

  return (
    <Sheet
      open={open}
      title={overriding ? 'Override the gate' : `${missing.length} ${missing.length === 1 ? 'thing' : 'things'} left before Ready`}
      onClose={close}
      busy={busy}
      footer={
        overriding ? (
          <>
            {error && <p className="error" role="alert">{error}</p>}
            <button
              className="button"
              disabled={busy}
              onClick={async () => {
                if (!reason.trim()) {
                  setError('Write why this segment is Ready without these fields.')
                  return
                }
                setBusy(true)
                try {
                  await onOverride(reason.trim())
                  close()
                } catch {
                  setError('That didn’t save. Try again.')
                } finally {
                  setBusy(false)
                }
              }}
            >
              {busy ? 'Saving…' : 'Mark ready anyway'}
            </button>
            <button className="button secondary" onClick={() => setOverriding(false)} disabled={busy}>
              Back
            </button>
          </>
        ) : (
          <>
            {canOverride && !infoOver && (
              <button className="button secondary" onClick={() => setOverriding(true)}>
                Override as sponsor
              </button>
            )}
          </>
        )
      }
    >
      {overriding ? (
        <>
          <p className="sheet-note">
            This marks <strong>{seg.title || 'this segment'}</strong> Ready with {missing.length} required{' '}
            {missing.length === 1 ? 'field' : 'fields'} empty. Officers will see your reason on the card.
          </p>
          <div className="field">
            <label className="field-label" htmlFor="override-reason">
              Reason
            </label>
            <textarea id="override-reason" className="input textarea" rows={3} value={reason} onChange={(e) => setReason(e.target.value)} />
          </div>
        </>
      ) : (
        <ul className="gap-list">
          {missing.map((f) => (
            <li key={f}>
              <span className="gap-text">
                <strong>{FIELD_LABELS[f] ?? f}</strong>
                {missingReason(seg, f, infoCapMin) && <span>{missingReason(seg, f, infoCapMin)}</span>}
              </span>
              <button
                className="text-button"
                onClick={() => {
                  close()
                  onFix(f)
                }}
              >
                Fix
              </button>
            </li>
          ))}
          {infoOver && canOverride && <li className="hint">An info segment over {infoCapMin} minutes can’t be overridden.</li>}
        </ul>
      )}
    </Sheet>
  )
}

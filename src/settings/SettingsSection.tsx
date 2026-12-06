import { useId, useState, type ReactNode } from 'react'

// One settings card with its own edit mode. In view mode it renders values only: no inputs and,
// for anyone who can't edit, no Edit button at all. Each card saves on its own, so a mistake
// in one section never blocks another.
export function SettingsSection<T>({
  title,
  value,
  canEdit,
  check,
  onSave,
  view,
  edit,
}: {
  title: string
  value: T
  canEdit: boolean
  check: (draft: T) => string[]
  onSave: (draft: T) => Promise<void>
  view: (value: T) => ReactNode
  edit: (draft: T, setDraft: (next: T) => void) => ReactNode
}) {
  const headingId = useId()
  const [draft, setDraft] = useState<T | null>(null)
  const [tried, setTried] = useState(false)
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState<string>()
  const [justSaved, setJustSaved] = useState(false)

  const editing = draft !== null && canEdit
  const problems = editing ? check(draft) : []

  function start() {
    setDraft(structuredClone(value))
    setTried(false)
    setSaveError(undefined)
    setJustSaved(false)
  }

  async function save() {
    if (!draft) return
    setTried(true)
    if (problems.length > 0) return
    setSaving(true)
    setSaveError(undefined)
    try {
      await onSave(draft)
      setDraft(null)
      setJustSaved(true)
    } catch {
      setSaveError('That didn’t save. Check your connection and try again.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <section className="card" aria-labelledby={headingId}>
      <div className="card-head">
        <h2 id={headingId} className="card-title">
          {title}
        </h2>
        {canEdit && !editing && (
          <button className="text-button" onClick={start} aria-label={`Edit ${title}`}>
            Edit
          </button>
        )}
        {!editing && justSaved && (
          <span className="saved" role="status">
            Saved
          </span>
        )}
      </div>

      {editing ? (
        <>
          <div className="edit-body">{edit(draft, setDraft)}</div>
          {tried && problems.length > 0 && (
            <ul className="problems" role="alert">
              {problems.map((p) => (
                <li key={p}>{p}</li>
              ))}
            </ul>
          )}
          {saveError && (
            <p className="error" role="alert">
              {saveError}
            </p>
          )}
          <div className="edit-actions">
            <button className="button" onClick={save} disabled={saving} aria-busy={saving}>
              {saving ? 'Saving…' : 'Save'}
            </button>
            <button className="button secondary" onClick={() => setDraft(null)} disabled={saving}>
              Cancel
            </button>
          </div>
        </>
      ) : (
        view(value)
      )}
    </section>
  )
}

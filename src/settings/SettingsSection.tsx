import { useId, useState, type ReactNode } from 'react'

// One settings card with its own edit mode. With a summary it is a row in a settings group
// instead: the title and current value show, and the rest opens in place when tapped. In view mode it renders values only: no inputs and,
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
  summary,
}: {
  summary?: (value: T) => ReactNode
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

  const editButton = canEdit && !editing && (
    <button className="text-button" onClick={start} aria-label={`Edit ${title}`}>
      Edit
    </button>
  )
  const savedNote = !editing && justSaved && (
    <span className="saved" role="status">
      Saved
    </span>
  )
  const body = editing ? (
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
  )

  if (summary) {
    return (
      <details className="set-row">
        <summary>
          <span className="set-row-text">
            <span className="set-row-title">{title}</span>
            <span className="set-row-sum">{summary(value)}</span>
          </span>
          <svg className="set-row-chev" width="20" height="20" viewBox="0 0 20 20" aria-hidden="true">
            <path d="M7 4l6 6-6 6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </summary>
        <div className="set-row-body">
          {(editButton || savedNote) && (
            <div className="set-row-tools">
              {savedNote}
              {editButton}
            </div>
          )}
          {body}
        </div>
      </details>
    )
  }

  return (
    <section className="card" aria-labelledby={headingId}>
      <div className="card-head">
        <h2 id={headingId} className="card-title">
          {title}
        </h2>
        {editButton}
        {savedNote}
      </div>
      {body}
    </section>
  )
}

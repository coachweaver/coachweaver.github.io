import { useEffect, useRef, type ReactNode } from 'react'

// A bottom sheet that asks before a change that matters (role changes, gate overrides).
// It uses the browser's own <dialog>, which keeps focus inside and closes on Escape.
export function ConfirmSheet({
  open,
  title,
  children,
  confirmLabel,
  busy,
  error,
  onConfirm,
  onCancel,
}: {
  open: boolean
  title: string
  children: ReactNode
  confirmLabel: string
  busy?: boolean
  error?: string
  onConfirm: () => void
  onCancel: () => void
}) {
  const ref = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    const dialog = ref.current
    if (!dialog) return
    if (open && !dialog.open) dialog.showModal()
    if (!open && dialog.open) dialog.close()
  }, [open])

  return (
    <dialog
      ref={ref}
      className="sheet"
      aria-labelledby="sheet-title"
      onCancel={(e) => {
        e.preventDefault()
        if (!busy) onCancel()
      }}
      onClick={(e) => {
        // A tap on the dimmed area outside the sheet cancels.
        if (e.target === e.currentTarget && !busy) onCancel()
      }}
    >
      <div className="sheet-body">
        <h2 id="sheet-title" className="sheet-title">
          {title}
        </h2>
        <div className="sheet-text">{children}</div>
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        <div className="sheet-actions">
          <button className="button" onClick={onConfirm} aria-busy={busy} disabled={busy}>
            {busy ? 'Saving…' : confirmLabel}
          </button>
          <button className="button secondary" onClick={onCancel} disabled={busy}>
            Cancel
          </button>
        </div>
      </div>
    </dialog>
  )
}

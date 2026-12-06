import { useEffect } from 'react'

// A short note after a change, with one way to take it back. It stays 8 seconds,
// long enough to read and reach the button.
export function UndoToast({
  message,
  onUndo,
  onDone,
  busy,
}: {
  message: string
  onUndo: () => void
  onDone: () => void
  busy?: boolean
}) {
  useEffect(() => {
    if (busy) return
    const t = window.setTimeout(onDone, 8000)
    return () => window.clearTimeout(t)
  }, [message, busy, onDone])

  return (
    <div className="toast" role="status">
      <p>{message}</p>
      <button className="toast-button" onClick={onUndo} disabled={busy}>
        {busy ? 'Undoing…' : 'Undo'}
      </button>
    </div>
  )
}

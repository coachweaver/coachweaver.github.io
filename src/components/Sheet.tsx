import { useEffect, useRef, type ReactNode } from 'react'

// A bottom sheet for short forms (new event, add task). It uses the browser's <dialog>,
// which keeps focus inside and closes on Escape. Tall content scrolls inside the sheet.
export function Sheet({
  open,
  title,
  onClose,
  children,
  footer,
  busy,
}: {
  open: boolean
  title: string
  onClose: () => void
  children: ReactNode
  footer: ReactNode
  busy?: boolean
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const d = ref.current
    if (!d) return
    if (open && !d.open) d.showModal()
    if (!open && d.open) d.close()
  }, [open])
  return (
    <dialog
      ref={ref}
      className="sheet form-sheet"
      aria-labelledby="form-sheet-title"
      onCancel={(e) => {
        e.preventDefault()
        if (!busy) onClose()
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget && !busy) onClose()
      }}
    >
      {open && (
        <div className="sheet-body">
          <div className="sheet-head">
            <h2 id="form-sheet-title" className="sheet-title">
              {title}
            </h2>
            <button className="sheet-close" onClick={onClose} disabled={busy} aria-label="Close">
              Close
            </button>
          </div>
          <div className="sheet-scroll">{children}</div>
          <div className="sheet-actions">{footer}</div>
        </div>
      )}
    </dialog>
  )
}

import { useEffect, useRef, useState, type PointerEvent as RPointerEvent } from 'react'
import { Sheet } from '../components/Sheet'
import { loadImage, prepareOriginal, savePhoto, type Crop } from './photos'

const STAGE = 280 // the square on screen, in CSS px
const MAX_ZOOM = 4

type View = { zoom: number; x: number; y: number } // x, y: the photo's top-left corner in the stage

// What the cropper opens: a newly picked file, or a saved photo (and where it was cut) to edit again.
export type PhotoSource = { file: File } | { data: string; crop?: Crop }

// Pick the part of a photo to keep: drag to move it, pinch or use the slider to zoom. The round
// frame shows what the crew will see, and the saved photo is the square around it.
export function PhotoCropper({ source, uid, onClose }: { source: PhotoSource | null; uid: string; onClose: () => void }) {
  const [img, setImg] = useState<HTMLImageElement | null>(null)
  const [url, setUrl] = useState<string>() // the plain JPEG copy the crop is cut from
  const [view, setView] = useState<View>({ zoom: 1, x: 0, y: 0 })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string>()
  const pointers = useRef(new Map<number, { x: number; y: number }>())
  const pinch = useRef<{ dist: number; zoom: number } | null>(null)

  useEffect(() => {
    if (!source) return
    let live = true
    setUrl(undefined)
    setError(undefined)
    setImg(null)
    const ready = 'file' in source ? prepareOriginal(source.file) : Promise.resolve(source.data)
    const crop = 'file' in source ? undefined : source.crop
    ready
      .then(async (data) => {
        const i = await loadImage(data)
        if (!live) return
        setUrl(data)
        setImg(i)
        setView(crop ? fromCrop(i, crop) : { zoom: 1, x: (STAGE - i.naturalWidth * base(i)) / 2, y: (STAGE - i.naturalHeight * base(i)) / 2 })
      })
      .catch(() => live && setError('That file isn’t a photo this phone can open. Try a JPEG, PNG or SVG.'))
    return () => {
      live = false
    }
  }, [source])

  // At zoom 1 the photo just covers the square.
  const base = (i: HTMLImageElement) => STAGE / Math.min(i.naturalWidth, i.naturalHeight)

  // Reopen a saved photo where it was cut: the crop square fills the frame again.
  function fromCrop(i: HTMLImageElement, c: Crop): View {
    const zoom = Math.min(MAX_ZOOM, Math.max(1, STAGE / (c.side * base(i))))
    const s = base(i) * zoom
    return clamp({ zoom, x: -c.x * s, y: -c.y * s }, i)
  }

  // Keep the photo covering the whole square, whatever the zoom and drag.
  function clamp(v: View, i = img): View {
    if (!i) return v
    const s = base(i) * v.zoom
    const w = i.naturalWidth * s
    const h = i.naturalHeight * s
    return { zoom: v.zoom, x: Math.min(0, Math.max(STAGE - w, v.x)), y: Math.min(0, Math.max(STAGE - h, v.y)) }
  }

  // Zoom around the middle of the frame, so the face stays put.
  function zoomTo(z: number, v = view) {
    if (!img) return
    const zoom = Math.min(MAX_ZOOM, Math.max(1, z))
    const k = zoom / v.zoom
    setView(clamp({ zoom, x: STAGE / 2 - (STAGE / 2 - v.x) * k, y: STAGE / 2 - (STAGE / 2 - v.y) * k }))
  }

  function down(e: RPointerEvent<HTMLDivElement>) {
    e.currentTarget.setPointerCapture(e.pointerId)
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
    if (pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()]
      pinch.current = { dist: Math.hypot(a.x - b.x, a.y - b.y), zoom: view.zoom }
    }
  }
  function move(e: RPointerEvent<HTMLDivElement>) {
    const prev = pointers.current.get(e.pointerId)
    if (!prev) return
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
    if (pointers.current.size === 2 && pinch.current) {
      const [a, b] = [...pointers.current.values()]
      zoomTo((pinch.current.zoom * Math.hypot(a.x - b.x, a.y - b.y)) / pinch.current.dist)
    } else if (pointers.current.size === 1) {
      setView((v) => clamp({ ...v, x: v.x + e.clientX - prev.x, y: v.y + e.clientY - prev.y }))
    }
  }
  function up(e: RPointerEvent<HTMLDivElement>) {
    pointers.current.delete(e.pointerId)
    if (pointers.current.size < 2) pinch.current = null
  }
  // Arrow keys move the photo, + and - zoom, for people not using touch.
  function key(e: React.KeyboardEvent) {
    const step = e.shiftKey ? 40 : 10
    const moves: Record<string, [number, number]> = { ArrowLeft: [step, 0], ArrowRight: [-step, 0], ArrowUp: [0, step], ArrowDown: [0, -step] }
    if (moves[e.key]) {
      e.preventDefault()
      setView((v) => clamp({ ...v, x: v.x + moves[e.key][0], y: v.y + moves[e.key][1] }))
    } else if (e.key === '+' || e.key === '=') zoomTo(view.zoom + 0.2)
    else if (e.key === '-') zoomTo(view.zoom - 0.2)
  }

  async function save() {
    if (!img || !url) return
    const s = base(img) * view.zoom
    const crop: Crop = { x: -view.x / s, y: -view.y / s, side: STAGE / s }
    setBusy(true)
    setError(undefined)
    try {
      await savePhoto(uid, img, crop, url)
      onClose()
    } catch {
      setError('That photo didn’t save. Try a different one, or check your connection.')
    } finally {
      setBusy(false)
    }
  }

  const s = img ? base(img) * view.zoom : 1
  return (
    <Sheet
      open={!!source}
      title="Fit your photo"
      onClose={onClose}
      busy={busy}
      footer={
        <div className="edit-actions">
          <button className="button" onClick={save} disabled={busy || !img} aria-busy={busy}>
            {busy ? 'Saving…' : 'Save photo'}
          </button>
          <button className="button secondary" onClick={onClose} disabled={busy}>
            Cancel
          </button>
        </div>
      }
    >
      <p className="sheet-note">Drag to move it. Pinch or use the slider to zoom. The circle is what the crew sees.</p>
      <div
        className="crop-stage"
        style={{ width: STAGE, height: STAGE }}
        tabIndex={0}
        role="group"
        aria-label="Photo position. Use the arrow keys to move it, plus and minus to zoom."
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={up}
        onKeyDown={key}
        onWheel={(e) => zoomTo(view.zoom - e.deltaY * 0.002)}
      >
        {img && url && (
          <img
            src={url}
            alt=""
            draggable={false}
            style={{ width: img.naturalWidth * s, height: img.naturalHeight * s, transform: `translate(${view.x}px, ${view.y}px)` }}
          />
        )}
        <span className="crop-ring" aria-hidden="true" />
      </div>
      <label className="field crop-zoom">
        <span className="field-label">Zoom</span>
        <input type="range" min={1} max={MAX_ZOOM} step={0.01} value={view.zoom} disabled={!img} onChange={(e) => zoomTo(Number(e.target.value))} />
      </label>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
    </Sheet>
  )
}

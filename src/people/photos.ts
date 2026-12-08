import { useMemo } from 'react'
import { collection, deleteDoc, doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore'
import { db } from '../firebase'
import { useLiveQuery } from '../lib/useFirestore'

// Profile photos are made small on the phone (a 256px square JPEG, about 15 KB) and kept as text
// in photos/{uid}, so they live in Firestore with everything else and load with no extra service.
export const PHOTO_PX = 256
const MAX_CHARS = 60000

// The part of the photo to keep, in the photo's own pixels: a square from (x, y), side long.
export type Crop = { x: number; y: number; side: number }

export function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const i = new Image()
    i.onload = () => resolve(i)
    i.onerror = () => reject(new Error('unreadable'))
    i.src = src
  })
}

// The middle square, for when no crop was chosen.
export const centerCrop = (w: number, h: number): Crop => {
  const side = Math.min(w, h)
  return { x: (w - side) / 2, y: (h - side) / 2, side }
}

// The larger copy kept for editing later: at most 1024px on its long side, private to its owner.
export const ORIGINAL_PX = 1024
const ORIGINAL_MAX_CHARS = 900000

// An SVG's size from its viewBox, for SVGs that don't state a width and height.
export function svgSize(text: string): { w: number; h: number } | null {
  const m = text.match(/viewBox\s*=\s*["']\s*[-\d.]+[\s,]+[-\d.]+[\s,]+([\d.]+)[\s,]+([\d.]+)/i)
  return m && Number(m[1]) > 0 && Number(m[2]) > 0 ? { w: Number(m[1]), h: Number(m[2]) } : null
}

// The size to draw a picked image at: photos shrink to 1024px on the long side, drawings (SVG)
// are drawn at 1024px so their lines stay sharp.
export function sourceSize(w: number, h: number, vector: boolean): { w: number; h: number } {
  const k = vector ? ORIGINAL_PX / Math.max(w, h) : Math.min(1, ORIGINAL_PX / Math.max(w, h))
  return { w: Math.max(1, Math.round(w * k)), h: Math.max(1, Math.round(h * k)) }
}

// Draw onto white, so a see-through PNG or SVG doesn't turn black as a JPEG.
function whiteCanvas(w: number, h: number) {
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = '#fff'
  ctx.fillRect(0, 0, w, h)
  ctx.imageSmoothingQuality = 'high'
  return { canvas, ctx }
}

// Turns any picked file into one plain JPEG at a known size. The cropper works on this copy, so
// what you see is what gets cut. Cropping an SVG straight from the file cut the wrong part
// (Dec 8, 2026): browsers measure an SVG one way on screen and another way when drawing it.
export async function prepareOriginal(file: File): Promise<string> {
  const url = URL.createObjectURL(file)
  try {
    const img = await loadImage(url)
    const vector = file.type === 'image/svg+xml' || /\.svg$/i.test(file.name)
    let w = img.naturalWidth
    let h = img.naturalHeight
    if (vector || !w || !h) {
      const vb = svgSize(await file.text())
      if (vb && (!w || !h)) ({ w, h } = vb)
      if (!w || !h) w = h = ORIGINAL_PX
    }
    const size = sourceSize(w, h, vector)
    const { canvas, ctx } = whiteCanvas(size.w, size.h)
    ctx.drawImage(img, 0, 0, size.w, size.h)
    for (const q of [0.86, 0.75, 0.6, 0.45]) {
      const data = canvas.toDataURL('image/jpeg', q)
      if (data.length <= ORIGINAL_MAX_CHARS) return data
    }
    throw new Error('too big')
  } finally {
    URL.revokeObjectURL(url)
  }
}

function toSquareJpeg(img: HTMLImageElement, crop: Crop): string {
  const { canvas, ctx } = whiteCanvas(PHOTO_PX, PHOTO_PX)
  ctx.drawImage(img, crop.x, crop.y, crop.side, crop.side, 0, 0, PHOTO_PX, PHOTO_PX)
  for (const q of [0.82, 0.7, 0.55, 0.4]) {
    const data = canvas.toDataURL('image/jpeg', q)
    if (data.length <= MAX_CHARS) return data
  }
  throw new Error('too big')
}

// Saves the round photo everyone sees, and the larger copy plus the crop, so Edit photo can
// reopen it later right where you left it.
export async function savePhoto(uid: string, img: HTMLImageElement, crop: Crop, original: string) {
  const data = toSquareJpeg(img, crop)
  await Promise.all([
    setDoc(doc(db, 'photos', uid), { data, updatedAt: serverTimestamp() }),
    setDoc(doc(db, 'photoOriginals', uid), { data: original, crop, updatedAt: serverTimestamp() }),
  ])
}

// What Edit photo opens: the larger copy and its crop, or for photos saved before Dec 8, 2026,
// the small photo itself.
export async function loadOriginal(uid: string, fallback: string): Promise<{ data: string; crop?: Crop }> {
  try {
    const snap = await getDoc(doc(db, 'photoOriginals', uid))
    const o = snap.data() as { data?: string; crop?: Crop } | undefined
    if (o?.data) return { data: o.data, crop: o.crop }
  } catch {
    // Offline or not found: fall back to the small photo.
  }
  return { data: fallback }
}

export const removePhoto = (uid: string) => Promise.all([deleteDoc(doc(db, 'photos', uid)), deleteDoc(doc(db, 'photoOriginals', uid))])

// Every club member's photo, by uid. Club members only (the rules say so).
export function usePhotos(on = true) {
  const q = useLiveQuery<{ data: string }>(on ? collection(db, 'photos') : null, [on])
  return useMemo(() => new Map(q.status === 'ready' ? q.data.map((p) => [p.id, p.data]) : []), [q])
}

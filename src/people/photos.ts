import { useMemo } from 'react'
import { collection, deleteDoc, doc, serverTimestamp, setDoc } from 'firebase/firestore'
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

function toSquareJpeg(img: HTMLImageElement, crop: Crop): string {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = PHOTO_PX
  const ctx = canvas.getContext('2d')!
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(img, crop.x, crop.y, crop.side, crop.side, 0, 0, PHOTO_PX, PHOTO_PX)
  for (const q of [0.82, 0.7, 0.55, 0.4]) {
    const data = canvas.toDataURL('image/jpeg', q)
    if (data.length <= MAX_CHARS) return data
  }
  throw new Error('too big')
}

export async function savePhoto(uid: string, img: HTMLImageElement, crop: Crop) {
  const data = toSquareJpeg(img, crop)
  await setDoc(doc(db, 'photos', uid), { data, updatedAt: serverTimestamp() })
}

export const removePhoto = (uid: string) => deleteDoc(doc(db, 'photos', uid))

// Every club member's photo, by uid. Club members only (the rules say so).
export function usePhotos(on = true) {
  const q = useLiveQuery<{ data: string }>(on ? collection(db, 'photos') : null, [on])
  return useMemo(() => new Map(q.status === 'ready' ? q.data.map((p) => [p.id, p.data]) : []), [q])
}

import { addDoc, collection, doc, getDocs, orderBy, query, serverTimestamp, writeBatch } from 'firebase/firestore'
import { db } from '../firebase'
import { useLiveQuery } from '../lib/useFirestore'
import type { EventType, Segment } from '../../shared/types'
import { copyOfSegment, segmentsFromSnapshot, snapshotSegments, type SegmentSnapshot } from './templateLogic'

export type Template = { name: string; type: EventType; segments: SegmentSnapshot[]; createdBy: string }

export const useTemplates = (enabled: boolean) =>
  useLiveQuery<Template>(enabled ? query(collection(db, 'templates'), orderBy('name')) : null, [enabled])

export async function saveTemplate(name: string, type: EventType, segments: Segment[], uid: string) {
  await addDoc(collection(db, 'templates'), { name: name.trim(), type, segments: snapshotSegments(segments), createdBy: uid, createdAt: serverTimestamp() })
}

// Write a list of new segments into an event in one batch.
export async function addSegments(eventId: string, segs: Segment[], uid: string) {
  if (segs.length === 0) return
  const batch = writeBatch(db)
  for (const s of segs) {
    batch.set(doc(collection(db, 'events', eventId, 'segments')), { ...s, createdBy: uid, createdAt: serverTimestamp() })
  }
  await batch.commit()
}

export async function segmentsFromEvent(eventId: string, keepPhases: boolean): Promise<Segment[]> {
  const snap = await getDocs(collection(db, 'events', eventId, 'segments'))
  return segmentsFromSnapshot(snapshotSegments(snap.docs.map((d) => d.data() as Segment)), keepPhases)
}

export async function duplicateSegment(eventId: string, seg: Segment, order: number, uid: string): Promise<string> {
  const ref = await addDoc(collection(db, 'events', eventId, 'segments'), { ...copyOfSegment(seg, order), createdBy: uid, createdAt: serverTimestamp() })
  return ref.id
}

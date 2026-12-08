import { useEffect, useState } from 'react'
import { collection, collectionGroup, doc, onSnapshot, orderBy, query, where } from 'firebase/firestore'
import { db } from '../firebase'
import { useLiveDoc, useLiveQuery } from '../lib/useFirestore'
import type { MilestoneKey, MilestoneStatus, PlanEvent, Segment, Team } from '../../shared/types'

export type Person = { id: string; displayName: string; firstName?: string | null; team: Team | null; teams?: Team[]; title?: string | null; grade?: number | null; role: string; onRoster: boolean; active: boolean }
export type Milestone = { key: MilestoneKey; dueDate: string; status: MilestoneStatus }
export type Task = {
  title: string
  ownerUid?: string
  ownerTeam?: Team
  dueAt?: string // YYYY-MM-DD
  size: 'S' | 'M' | 'L'
  segmentId?: string | null
  done: boolean
  doneBy?: string | null
}
export type Coordination = {
  partner: string
  partnerType: 'club' | 'teacher' | 'coach' | 'team' | 'admin' | 'custodial' | 'av'
  need: string
  askBy?: string
  status: 'notAsked' | 'asked' | 'confirmed'
}

export const useEvents = () => useLiveQuery<PlanEvent>(query(collection(db, 'events'), orderBy('date')), [])
export const useEvent = (id: string) => useLiveDoc<PlanEvent>(doc(db, 'events', id), [id])
export const useSegments = (id: string) => useLiveQuery<Segment>(query(collection(db, 'events', id, 'segments'), orderBy('order')), [id])
export const useMilestones = (id: string) => useLiveQuery<Milestone>(collection(db, 'events', id, 'milestones'), [id])
export const useTasks = (id: string) => useLiveQuery<Task>(collection(db, 'events', id, 'tasks'), [id])
export const useCoordination = (id: string) => useLiveQuery<Coordination>(collection(db, 'events', id, 'coordination'), [id])

// Display names (names and teams only, no emails), readable by anyone at school.
export function usePeople() {
  const live = useLiveQuery<Omit<Person, 'id'>>(collection(db, 'people'), [])
  const list = live.status === 'ready' ? live.data.filter((p) => p.active !== false) : []
  list.sort((a, b) => a.displayName.localeCompare(b.displayName))
  const byId = new Map(list.map((p) => [p.id, p as Person]))
  return { status: live.status, list: list as Person[], name: (uid?: string | null) => (uid ? byId.get(uid)?.displayName ?? 'Someone' : '') }
}

// Across all events (My stuff). Each item carries its event id from the document path.
export type Mine<T> = T & { id: string; eventId: string }
// value can be a list (any of them matches), for tasks owned by any of your teams.
export function useAcrossEvents<T>(group: 'tasks' | 'segments', field: string, value: string | string[] | null | undefined): Mine<T>[] | null {
  const key = Array.isArray(value) ? value.join('|') : value
  const [items, setItems] = useState<Mine<T>[] | null>(null)
  useEffect(() => {
    if (!value || (Array.isArray(value) && value.length === 0)) {
      setItems([])
      return
    }
    setItems(null)
    return onSnapshot(
      query(collectionGroup(db, group), Array.isArray(value) ? where(field, 'in', value) : where(field, '==', value)),
      (snap) => setItems(snap.docs.map((d) => ({ ...(d.data() as T), id: d.id, eventId: d.ref.parent.parent!.id }))),
      () => setItems([]),
    )
  }, [group, field, key])
  return items
}

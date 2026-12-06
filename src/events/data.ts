import { collection, doc, orderBy, query } from 'firebase/firestore'
import { db } from '../firebase'
import { useLiveDoc, useLiveQuery } from '../lib/useFirestore'
import type { MilestoneKey, MilestoneStatus, PlanEvent, Segment, Team } from '../../shared/types'

export type Person = { id: string; displayName: string; team: Team | null; role: string; onRoster: boolean; active: boolean }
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
  return { list: list as Person[], name: (uid?: string | null) => (uid ? byId.get(uid)?.displayName ?? 'Someone' : '') }
}

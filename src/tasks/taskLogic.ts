import { daysBetween } from '../../shared/milestones'
import type { Team } from '../../shared/types'
import type { Coordination, Task } from '../events/data'

export const TEAMS: Team[] = ['Production', 'Game Masters', 'Promo']
export const SIZE_LABELS = { S: 'Small', M: 'Medium', L: 'Large' } as const

export type TaskState = 'done' | 'overdue' | 'due' | 'later' | 'noDate'

// Due means today or within the next 2 days, the same window the owner emails use.
export function taskState(t: Pick<Task, 'done' | 'dueAt'>, today: string): TaskState {
  if (t.done) return 'done'
  if (!t.dueAt) return 'noDate'
  const days = daysBetween(today, t.dueAt)
  if (days < 0) return 'overdue'
  if (days <= 2) return 'due'
  return 'later'
}

const RANK: Record<TaskState, number> = { overdue: 0, due: 1, later: 2, noDate: 3, done: 4 }

// Open work first, soonest first. Done tasks sink to the bottom.
export function sortTasks<T extends Pick<Task, 'done' | 'dueAt' | 'title'>>(tasks: T[], today: string): T[] {
  return [...tasks].sort(
    (a, b) =>
      RANK[taskState(a, today)] - RANK[taskState(b, today)] ||
      (a.dueAt ?? '9999').localeCompare(b.dueAt ?? '9999') ||
      a.title.localeCompare(b.title),
  )
}

// Matches the rules: editors can tick anything, members only their own or their team's.
export function canTick(t: Pick<Task, 'ownerUid' | 'ownerTeam'>, uid: string, myTeam: Team | null, isEditor: boolean, isMember: boolean): boolean {
  if (isEditor) return true
  if (!isMember) return false
  return t.ownerUid === uid || (!!t.ownerTeam && t.ownerTeam === myTeam)
}

export function isMine(t: Pick<Task, 'ownerUid' | 'ownerTeam'>, uid: string, myTeam: Team | null): boolean {
  return t.ownerUid === uid || (!!t.ownerTeam && t.ownerTeam === myTeam)
}

// A partner ask is late when its ask-by date has passed and nobody has asked yet.
export function askState(c: Pick<Coordination, 'askBy' | 'status'>, today: string): 'late' | 'soon' | 'ok' {
  if (c.status !== 'notAsked' || !c.askBy) return 'ok'
  const days = daysBetween(today, c.askBy)
  if (days < 0) return 'late'
  if (days <= 2) return 'soon'
  return 'ok'
}

export const PARTNER_TYPES: Record<Coordination['partnerType'], string> = {
  club: 'Club',
  teacher: 'Teacher',
  coach: 'Coach',
  team: 'Team',
  admin: 'Admin',
  custodial: 'Custodial',
  av: 'AV',
}
export const ASK_STATUS: Record<Coordination['status'], string> = { notAsked: 'Not asked', asked: 'Asked', confirmed: 'Confirmed' }

export type TaskDraft = { title: string; ownerUid: string; ownerTeam: Team | ''; dueAt: string; size: Task['size'] | ''; segmentId: string }

export function checkTask(d: TaskDraft): string[] {
  const problems: string[] = []
  if (!d.title.trim()) problems.push('Add what needs doing.')
  if (!d.ownerUid && !d.ownerTeam) problems.push('Pick a person or a team.')
  if (!d.size) problems.push('Pick a size.')
  return problems
}

// One owner only: a person or a team, never both.
export function taskDoc(d: TaskDraft) {
  return {
    title: d.title.trim(),
    ownerUid: d.ownerTeam ? null : d.ownerUid,
    ownerTeam: d.ownerTeam || null,
    dueAt: d.dueAt || null,
    size: d.size,
    segmentId: d.segmentId || null,
  }
}

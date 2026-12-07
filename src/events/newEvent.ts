import type { EventType, Phase } from '../../shared/types'

export type NewEventDraft = {
  type: EventType
  title: string
  date: string
  startTime: string
  theme: string
  goals: string[]
  sport: string
  gameKey?: string // set when a home game is picked from the sports schedule
}

export function checkNewEvent(d: NewEventDraft): string[] {
  const problems: string[] = []
  if (!d.title.trim()) problems.push('Give the event a title.')
  if (!/^\d{4}-\d{2}-\d{2}$/.test(d.date)) problems.push(d.type === 'homeGame' ? 'Pick the game, or its date.' : 'Pick the event date.')
  const goals = d.goals.map((g) => g.trim()).filter(Boolean)
  if (goals.length === 0) problems.push('Write at least one goal. The Crew Chief plans from your goals.')
  if (goals.length > 3) problems.push('Keep it to 3 goals or fewer.')
  if (d.type === 'homeGame' && !d.sport) problems.push(d.gameKey ? 'Pick the closest game format.' : 'Pick the sport.')
  return problems
}

export function newEventDoc(d: NewEventDraft, phaseBoxes: Record<Phase, number> | undefined, uid: string) {
  return {
    type: d.type,
    title: d.title.trim(),
    date: d.date,
    startTime: d.startTime || '',
    theme: d.theme.trim(),
    goals: d.goals.map((g) => g.trim()).filter(Boolean),
    ...(d.type === 'homeGame' ? { sport: d.sport, phaseBoxes, ...(d.gameKey ? { gameKey: d.gameKey } : {}) } : {}),
    status: 'Planning' as const,
    createdBy: uid,
  }
}

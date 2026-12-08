// The planning data shapes, shared by the app and the Cloud Functions.

export type EventType = 'pepRally' | 'homeGame'
export type EventStatus = 'Planning' | 'Ready' | 'Locked' | 'Done'
export type SegmentType = 'game' | 'hype' | 'recognition' | 'info'
export type SegmentStatus = 'notReady' | 'ready' | 'locked'
export type CrowdRole = 'watch' | 'cheer' | 'play'
export type Phase = 'Pregame' | 'Breaks' | 'Halftime' | 'Postgame'
export type Team = 'Production' | 'Game Masters' | 'Promo'
export const TEAMS: Team[] = ['Production', 'Game Masters', 'Promo']

// A person can be on several teams. Older records hold one team in \`team\`.
export function teamsOf(u: { teams?: unknown; team?: unknown } | null | undefined): Team[] {
  if (!u) return []
  if (Array.isArray(u.teams)) return u.teams.filter((t): t is Team => (TEAMS as unknown[]).includes(t))
  return (TEAMS as unknown[]).includes(u.team) ? [u.team as Team] : []
}
export type MilestoneKey = 'kickoff' | 'drafts' | 'ready' | 'rehearsal' | 'lock' | 'debriefClose'
export type MilestoneStatus = 'upcoming' | 'due' | 'behind' | 'done'

export type Supply = { item: string; qty: number; bringerUid: string }

export type Segment = {
  id?: string
  order: number
  phase?: Phase
  type: SegmentType
  title?: string
  ownerUid?: string
  minutes?: number
  energy?: number
  crowdRole?: CrowdRole
  crowdAction?: string
  transitionOut?: string
  // game
  howToPlay?: string[]
  winCondition?: string
  players?: string
  supplies?: Supply[]
  suppliesNone?: boolean
  songLink?: string
  songNone?: boolean
  setupResetOwnerUid?: string
  gameId?: string
  // hype
  performers?: string
  mediaLink?: string
  mediaNone?: boolean
  startCue?: string
  // recognition
  honorees?: string
  nameListLink?: string
  presenterUid?: string
  walkupLink?: string
  walkupNone?: boolean
  // info
  speaker?: string
  keyMessage?: string
  status: SegmentStatus
  missingFields?: string[]
  overrideReason?: string
  rehearsalActualSec?: number // seconds the segment took in the latest saved rehearsal
  readyBy?: string
}

export type EventSummary = {
  minutesUsed: number
  segmentsReady: number
  segmentsTotal: number
  overClock: boolean
}

export type PlanEvent = {
  id?: string
  type: EventType
  title: string
  date: string // YYYY-MM-DD
  startTime?: string // HH:MM
  theme?: string
  goals: string[]
  sport?: string
  gameKey?: string // the sports schedule game this home game event was made from (date|sport|opponent|time)
  phaseBoxes?: Record<Phase, number>
  status: EventStatus
  signedOffBy?: string | null
  summary?: EventSummary
  calendarEventIds?: Partial<Record<MilestoneKey | 'event', string>> // written only by calendarSync
  demo?: boolean // set only by scripts/demoRally.ts: kept off the calendar and out of every email
}

export const PHASES: Phase[] = ['Pregame', 'Breaks', 'Halftime', 'Postgame']
export const MAX_SUPPLIES = 6 // matches the security rules

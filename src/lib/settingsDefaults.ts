// Starting values for settings/app. The seed script writes these once, then Sponsors edit
// them on the Settings screen. Keep this file free of imports so scripts can load it directly.

export type Phase = 'Pregame' | 'Breaks' | 'Halftime' | 'Postgame'
export const PHASES: Phase[] = ['Pregame', 'Breaks', 'Halftime', 'Postgame']

export type MilestoneKey = 'kickoff' | 'drafts' | 'ready' | 'rehearsal' | 'lock' | 'debriefClose'
export const MILESTONE_KEYS: MilestoneKey[] = ['kickoff', 'drafts', 'ready', 'rehearsal', 'lock', 'debriefClose']
export const MILESTONE_LABELS: Record<MilestoneKey, string> = {
  kickoff: 'Kickoff',
  drafts: 'Drafts',
  ready: 'Ready',
  rehearsal: 'Rehearsal',
  lock: 'Lock',
  debriefClose: 'Debrief closes',
}

export type LogisticsBlock = { name: string; min: number }

export type AppSettings = {
  schoolDomain: string
  schoolYearEnd: string // YYYY-MM-DD, the last day officer roles last
  coachDailyCap: number
  membersCanEdit?: boolean // members may edit plans too; off unless a sponsor turns it on
  coachingPrinciples: string[]
  eventTypes: {
    pepRally: {
      totalMin: number
      logisticsBlocks: LogisticsBlock[]
      showMin: number
      milestoneOffsets: Record<MilestoneKey, number>
    }
    homeGame: {
      phases: Phase[]
      phaseDefaultsBySport: Record<string, Record<Phase, number>>
      milestoneOffsets: Record<MilestoneKey, number>
    }
  }
  infoCapMin: number
  energyRules: { openMin: number; closeMin: number; lowThreshold: number }
  requiredFields: Record<'universal' | 'game' | 'hype' | 'recognition' | 'info', string[]>
  // Gym addresses for Open Maps on the sports schedule. GMC is built in (src/sports/maps.ts).
  venueAddresses?: VenueAddress[]
}

export type VenueAddress = { venue: string; address: string }

export const DEFAULT_SETTINGS: AppSettings = {
  schoolDomain: 'greermiddlecollege.org',
  schoolYearEnd: '2027-05-14',
  coachDailyCap: 30,
  coachingPrinciples: [
    'The crowd is part of the show, not an audience for announcements.',
    'Every segment earns or spends energy. Order matters.',
    'Every handoff is planned. No dead air.',
    'Plan early, rehearse once, lock the day before.',
    'No one is surprised. Partners hear from us well before the day.',
    'Everyone can join in. Games and words are safe and kind to every student.',
  ],
  eventTypes: {
    pepRally: {
      totalMin: 30,
      logisticsBlocks: [
        { name: 'Arrival and seating', min: 2 },
        { name: 'Dismissal', min: 1 },
      ],
      showMin: 27,
      milestoneOffsets: { kickoff: -21, drafts: -14, ready: -7, rehearsal: -3, lock: -1, debriefClose: 2 },
    },
    homeGame: {
      phases: PHASES,
      phaseDefaultsBySport: {
        Basketball: { Pregame: 10, Breaks: 6, Halftime: 10, Postgame: 5 },
        Football: { Pregame: 15, Breaks: 6, Halftime: 15, Postgame: 5 },
        Soccer: { Pregame: 10, Breaks: 2, Halftime: 10, Postgame: 5 },
        Volleyball: { Pregame: 10, Breaks: 4, Halftime: 5, Postgame: 5 },
      },
      milestoneOffsets: { kickoff: -10, drafts: -7, ready: -4, rehearsal: -2, lock: -1, debriefClose: 2 },
    },
  },
  infoCapMin: 2,
  energyRules: { openMin: 3, closeMin: 4, lowThreshold: 2 },
  requiredFields: {
    universal: ['title', 'ownerUid', 'minutes', 'energy', 'crowdRole', 'crowdAction', 'transitionOut'],
    game: ['howToPlay', 'winCondition', 'players', 'supplies', 'songLink', 'setupResetOwnerUid'],
    hype: ['performers', 'mediaLink', 'startCue'],
    recognition: ['honorees', 'nameListLink', 'presenterUid', 'walkupLink'],
    info: ['speaker', 'keyMessage'],
  },
}

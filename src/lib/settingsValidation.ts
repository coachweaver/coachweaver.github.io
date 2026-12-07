// Checks for each Settings section. Each returns a list of plain-language problems.
// An empty list means the section can be saved.
import { MILESTONE_KEYS, MILESTONE_LABELS, PHASES, type AppSettings, type LogisticsBlock, type MilestoneKey } from './settingsDefaults'

const whole = (n: unknown): n is number => typeof n === 'number' && Number.isInteger(n)
const between = (n: unknown, lo: number, hi: number) => whole(n) && n >= lo && n <= hi

export function showMinutes(totalMin: number, blocks: LogisticsBlock[]): number {
  return totalMin - blocks.reduce((sum, b) => sum + b.min, 0)
}

export function checkPepRallyClock(totalMin: unknown, blocks: LogisticsBlock[]): string[] {
  const problems: string[] = []
  if (!between(totalMin, 10, 120)) problems.push('Total minutes must be a whole number from 10 to 120.')
  if (blocks.length === 0) problems.push('Add at least one logistics block, such as seating.')
  blocks.forEach((b, i) => {
    if (!b.name.trim()) problems.push(`Logistics block ${i + 1} needs a name.`)
    if (!between(b.min, 1, 30)) problems.push(`${b.name.trim() || `Block ${i + 1}`} must be 1 to 30 minutes.`)
  })
  if (whole(totalMin) && blocks.every((b) => whole(b.min)) && showMinutes(totalMin, blocks) < 5) {
    problems.push('Logistics leave less than 5 minutes of show time.')
  }
  return problems
}

// Offsets are stored as days from the event: negative before, positive after.
export function checkMilestoneOffsets(offsets: Record<MilestoneKey, number>): string[] {
  const problems: string[] = []
  const before = MILESTONE_KEYS.filter((k) => k !== 'debriefClose')
  for (const k of before) {
    if (!between(offsets[k], -60, -1)) problems.push(`${MILESTONE_LABELS[k]} must be 1 to 60 days before the event.`)
  }
  if (!between(offsets.debriefClose, 1, 14)) problems.push('Debrief must close 1 to 14 days after the event.')
  for (let i = 1; i < before.length; i++) {
    const earlier = before[i - 1]
    const later = before[i]
    if (whole(offsets[earlier]) && whole(offsets[later]) && offsets[earlier] >= offsets[later]) {
      problems.push(`${MILESTONE_LABELS[earlier]} has to come before ${MILESTONE_LABELS[later]}.`)
    }
  }
  return problems
}

export function checkPhaseBoxes(bySport: AppSettings['eventTypes']['homeGame']['phaseDefaultsBySport']): string[] {
  const problems: string[] = []
  const names = Object.keys(bySport)
  if (names.length === 0) problems.push('Add at least one sport.')
  const seen = new Set<string>()
  for (const sport of names) {
    if (!sport.trim()) problems.push('Each sport needs a name.')
    const key = sport.trim().toLowerCase()
    if (seen.has(key)) problems.push(`${sport} is listed twice.`)
    seen.add(key)
    for (const p of PHASES) {
      if (!between(bySport[sport][p], 0, 60)) problems.push(`${sport || 'A sport'}: ${p} must be 0 to 60 minutes.`)
    }
  }
  return problems
}

export function checkReadiness(infoCapMin: unknown): string[] {
  return between(infoCapMin, 1, 10) ? [] : ['The info segment limit must be 1 to 10 minutes.']
}

export function checkEnergyRules(r: AppSettings['energyRules']): string[] {
  const problems: string[] = []
  if (!between(r.openMin, 1, 5)) problems.push('The opening energy must be 1 to 5.')
  if (!between(r.closeMin, 1, 5)) problems.push('The closing energy must be 1 to 5.')
  if (!between(r.lowThreshold, 1, 4)) problems.push('The low energy level must be 1 to 4.')
  return problems
}

export function checkPrinciples(list: string[]): string[] {
  const problems: string[] = []
  if (list.length === 0) problems.push('Keep at least one crew principle.')
  if (list.length > 12) problems.push('Keep it to 12 principles or fewer, so the Chief can use them all.')
  list.forEach((p, i) => {
    if (!p.trim()) problems.push(`Principle ${i + 1} is empty. Write it or remove it.`)
    if (p.length > 200) problems.push(`Principle ${i + 1} is over 200 characters. Shorten it.`)
  })
  return problems
}

export function checkClub(schoolYearEnd: string, coachDailyCap: unknown): string[] {
  const problems: string[] = []
  const valid = /^\d{4}-\d{2}-\d{2}$/.test(schoolYearEnd) && !Number.isNaN(Date.parse(`${schoolYearEnd}T12:00:00Z`))
  if (!valid) problems.push('Pick the last day of the school year.')
  if (!between(coachDailyCap, 0, 500)) problems.push('The daily Crew Chief limit must be 0 to 500.')
  return problems
}

export function checkVenueAddresses(list: { venue: string; address: string }[]): string[] {
  const problems: string[] = []
  if (list.some((v) => !v.venue.trim() || !v.address.trim())) problems.push('Give every gym a name and an address, or remove it.')
  const names = list.map((v) => v.venue.trim().toLowerCase()).filter(Boolean)
  if (new Set(names).size !== names.length) problems.push('Each gym can be listed once.')
  if (list.length > 80) problems.push('Keep it to 80 gyms or fewer.')
  return problems
}

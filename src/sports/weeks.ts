import { addDays, daysBetween } from '../../shared/milestones'
import type { SportsGame } from '../../shared/sports'

// Weeks run Sunday to Saturday, like a US wall calendar. Dates are plain YYYY-MM-DD strings in the school's time zone.
export function weekStart(date: string): string {
  const day = new Date(`${date}T12:00:00Z`).getUTCDay() // 0 Sunday
  return addDays(date, -day)
}

export function weekLabel(start: string, today: string): string {
  const diff = daysBetween(weekStart(today), start) / 7
  if (diff === 0) return 'This week'
  if (diff === 1) return 'Next week'
  if (diff === -1) return 'Last week'
  const d = new Date(`${start}T12:00:00Z`)
  return `Week of ${d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' })}`
}

// seasons: the seasons switched on. Past games are never shown.
export type GameFilters = { sport: string; homeAway: '' | 'Home' | 'Away'; seasons: string[] }

export function filterSports(games: SportsGame[], f: GameFilters, today: string, seasonOfGame: (g: SportsGame) => string = (g) => g.season): SportsGame[] {
  return games.filter(
    (g) =>
      g.date >= today &&
      f.seasons.includes(seasonOfGame(g)) &&
      (!f.sport || g.sport === f.sport) &&
      (!f.homeAway || g.homeAway === f.homeAway),
  )
}

export function groupByWeek(games: SportsGame[]): { start: string; games: SportsGame[] }[] {
  const groups: { start: string; games: SportsGame[] }[] = []
  for (const g of games) {
    const start = weekStart(g.date)
    const last = groups[groups.length - 1]
    if (last && last.start === start) last.games.push(g)
    else groups.push({ start, games: [g] })
  }
  return groups
}

// "VS Palmetto" at home or a neutral site, "@ BMC" away.
export function matchup(g: SportsGame): string {
  if (!g.opponent) return g.kind
  return `${g.homeAway === 'Away' ? '@' : 'VS'} ${g.opponent}`
}

// When JV and varsity play the same night, JV starts at 5:00 PM and varsity at 7:30 PM.
export const JV_TIME = '5:00 PM'
export const VARSITY_TIME = '7:30 PM'
const both = (g: Pick<SportsGame, 'team'>) => /jv/i.test(g.team ?? '') && /varsity/i.test(g.team ?? '')

// "JV 5:00 PM · Varsity 7:30 PM", "Varsity 6:00 PM", or just the time.
export function timeLine(g: Pick<SportsGame, 'team' | 'time'>): string {
  if (both(g)) return `JV ${JV_TIME} · Varsity ${VARSITY_TIME}`
  const level = /^jv\b/i.test(g.team ?? '') ? 'JV' : /^varsity\b/i.test(g.team ?? '') ? 'Varsity' : ''
  if (!g.time) return level ? `${level} · Time not set` : 'Time not set'
  return level ? `${level} ${g.time}` : g.time
}

// The start time a Pit Crew event takes from a game: varsity's on a JV and varsity night.
export function startTimeOf(g: Pick<SportsGame, 'team' | 'time'>): string {
  return both(g) ? VARSITY_TIME : g.time
}

// Games already in date order, split into one group per day.
export function groupByDay(games: SportsGame[]): { date: string; games: SportsGame[] }[] {
  const days: { date: string; games: SportsGame[] }[] = []
  for (const g of games) {
    const last = days[days.length - 1]
    if (last && last.date === g.date) last.games.push(g)
    else days.push({ date: g.date, games: [g] })
  }
  return days
}

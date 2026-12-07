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

export type GameFilters = { sport: string; homeAway: '' | 'Home' | 'Away'; showPast: boolean }

export function filterSports(games: SportsGame[], f: GameFilters, today: string): SportsGame[] {
  return games.filter(
    (g) => (f.showPast || g.date >= today) && (!f.sport || g.sport === f.sport) && (!f.homeAway || g.homeAway === f.homeAway),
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

// "vs Palmetto" at home or a neutral site, "at BMC" away.
export function matchup(g: SportsGame): string {
  if (!g.opponent) return g.kind
  return `${g.homeAway === 'Away' ? 'at' : 'vs'} ${g.opponent}`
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

import { daysBetween } from '../../shared/milestones'
import type { SportsGame } from '../../shared/sports'

// Seasons as the schedule shows them: each one runs from its first game to its last.
// Past seasons and past games aren't offered. The season under way (or the next one, in a
// gap between seasons) is on by default. Later seasons can be switched on.

export type Season = { name: string; first: string; last: string; sports: string[]; current: boolean }

// The season a game belongs to: its own, or for a hand-added game with none, the season whose
// dates it falls in (or the next one after it).
export function seasonOf(g: Pick<SportsGame, 'season' | 'date'>, spans: Pick<Season, 'name' | 'first' | 'last'>[]): string {
  if (g.season) return g.season
  return (spans.find((s) => g.date >= s.first && g.date <= s.last) ?? spans.find((s) => g.date < s.first))?.name ?? ''
}

// Seasons that still have games from today on, in date order, with the current one marked.
export function upcomingSeasons(games: SportsGame[], today: string): Season[] {
  const spans = new Map<string, { first: string; last: string }>()
  for (const g of games) {
    if (!g.season) continue
    const s = spans.get(g.season)
    if (!s) spans.set(g.season, { first: g.date, last: g.date })
    else {
      if (g.date < s.first) s.first = g.date
      if (g.date > s.last) s.last = g.date
    }
  }
  const all = [...spans].map(([name, s]) => ({ name, ...s })).sort((a, b) => a.first.localeCompare(b.first))
  const sports = new Map<string, Set<string>>()
  for (const g of games) {
    if (g.date < today) continue
    const name = seasonOf(g, all)
    if (!sports.has(name)) sports.set(name, new Set())
    sports.get(name)!.add(g.sport)
  }
  const open = all.filter((s) => s.last >= today && sports.has(s.name))
  const current = open.find((s) => s.first <= today) ?? open[0]
  return open.map((s) => ({ ...s, sports: [...sports.get(s.name)!].sort(), current: s === current }))
}

// "Now, through Feb 11", "Starts Feb 16" or "Starts tomorrow".
export function seasonNote(s: Season, today: string): string {
  const day = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' })
  if (s.first <= today) return `Now, through ${day(s.last)}`
  const days = daysBetween(today, s.first)
  if (days === 1) return 'Starts tomorrow'
  if (days < 7) return `Starts in ${days} days`
  return `Starts ${day(s.first)}`
}

// The short note on a season chip: "now", or the day it starts.
export function seasonShort(s: Season, today: string): string {
  if (s.first <= today) return 'now'
  const days = daysBetween(today, s.first)
  if (days === 1) return 'tomorrow'
  return new Date(`${s.first}T12:00:00Z`).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' })
}

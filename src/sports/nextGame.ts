import type { ShownGame } from './edits'

// Minutes after midnight for "6:00 PM". A game with no time yet sorts last on its day.
export function clockMinutes(time: string): number {
  const m = /^(\d{1,2}):(\d{2})\s*([AP]M)$/i.exec(time.trim())
  if (!m) return 24 * 60
  return ((Number(m[1]) % 12) + (m[3].toUpperCase() === 'PM' ? 12 : 0)) * 60 + Number(m[2])
}

// The next game still on the schedule (today counts until its start time has passed), and the
// next home game when that's a different one, since home games are the crew's to run.
export function nextGames(games: ShownGame[], today: string, nowMinutes: number): { next: ShownGame | null; nextHome: ShownGame | null } {
  const upcoming = games
    .filter((g) => g.status === 'scheduled')
    .filter((g) => g.date > today || (g.date === today && clockMinutes(g.time) >= nowMinutes - 60))
    .sort((a, b) => a.date.localeCompare(b.date) || clockMinutes(a.time) - clockMinutes(b.time))
  const next = upcoming[0] ?? null
  const home = upcoming.find((g) => g.homeAway === 'Home') ?? null
  return { next, nextHome: home && home !== next ? home : null }
}

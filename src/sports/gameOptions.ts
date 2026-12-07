// Turning a game on the sports schedule into a home game event: the label in the picker,
// the start time, the sport's minute boxes and a key that ties the event back to the game.
import type { SportsGame } from '../../shared/sports'
import { matchup } from './weeks'

// The time is part of it because JV and varsity can play the same team on the same day.
export function gameKey(g: Pick<SportsGame, 'date' | 'sport' | 'opponent' | 'time'>): string {
  return `${g.date}|${g.sport}|${g.opponent}|${g.time}`
}

// "6:00 PM" or "4:30 pm" to "18:00" / "16:30". Anything else gives ''.
export function to24h(time: string): string {
  const m = /^\s*(\d{1,2}):(\d{2})\s*([ap])\.?m\.?\s*$/i.exec(time)
  if (!m) return ''
  let h = Number(m[1]) % 12
  if (m[3].toLowerCase() === 'p') h += 12
  return `${String(h).padStart(2, '0')}:${m[2]}`
}

// The settings sport whose name appears in the schedule's ("Girls Basketball" to "Basketball").
export function settingsSport(scheduleSport: string, settingsSports: string[]): string {
  return settingsSports.find((s) => scheduleSport.toLowerCase().includes(s.toLowerCase())) ?? ''
}

const shortDay = (d: string) =>
  new Date(`${d}T12:00:00Z`).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', timeZone: 'UTC' })

export function gameLabel(g: SportsGame): string {
  return `${shortDay(g.date)} · ${g.sport} ${matchup(g)}`
}

export function gameTitle(g: SportsGame): string {
  return `${g.sport} ${matchup(g)}`
}

// Games from today on, in date order, that can still get an event.
export function upcomingGames(games: SportsGame[], today: string): SportsGame[] {
  return games.filter((g) => g.date >= today && g.opponent)
}

type EventLike = { id: string; type: string; date: string; sport?: string; gameKey?: string }

// The home game event planned for this game, if there is one. Events made from the schedule
// carry its key. Older ones match on the date and the sport.
export function plannedEventFor<E extends EventLike>(g: SportsGame, events: E[]): E | undefined {
  const key = gameKey(g)
  return (
    events.find((e) => e.type === 'homeGame' && e.gameKey === key) ??
    events.find((e) => e.type === 'homeGame' && !e.gameKey && e.date === g.date && !!e.sport && g.sport.toLowerCase().includes(e.sport.toLowerCase()))
  )
}
